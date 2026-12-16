import "@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "@supabase/supabase-js";

const MAX_REQUEST_BYTES = 16 * 1024;
const ALLOWED_ENQUIRY_TYPES = new Set(["contact", "sponsorship"]);
const ALLOWED_SOURCE_PAGES = new Set(["/datara", "/datara/contact", "/datara/partners"]);
const ALLOWED_INPUT_KEYS = new Set([
  "enquiry_type",
  "name",
  "email",
  "phone",
  "organisation",
  "organization_name",
  "subject",
  "sponsorship_interest",
  "message",
  "website",
  "source_page",
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_CHARS_TEXT = (value: unknown): string | null =>
  typeof value === "string" ? value.trim() : null;

const GENERIC_SUCCESS_BODY = {
  accepted: true,
  message: "Thank you. Your enquiry has been received.",
};

function parseAllowedOrigins(rawOrigins: string | undefined): Set<string> {
  const allowed = new Set<string>();
  if (!rawOrigins) return allowed;

  for (const part of rawOrigins.split(",")) {
    const candidate = part.trim();
    if (!candidate || candidate === "*") continue;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        allowed.add(parsed.origin);
      }
    } catch {
      // Ignore malformed origin entries
    }
  }
  return allowed;
}

function buildCorsHeaders(allowedOrigin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    Vary: "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Cache-Control": "no-store",
  };
  if (allowedOrigin) {
    headers["Access-Control-Allow-Origin"] = allowedOrigin;
  }
  return headers;
}

function jsonResponse(
  status: number,
  body: Record<string, unknown>,
  corsHeaders: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

function isValidIpv4(ip: string): boolean {
  const parts = ip.split(".");
  if (parts.length !== 4) return false;
  return parts.every((seg) => {
    if (!/^\d{1,3}$/.test(seg)) return false;
    if (seg.length > 1 && seg.startsWith("0")) return false;
    const num = Number(seg);
    return num >= 0 && num <= 255;
  });
}

function isValidIpv6(ip: string): boolean {
  if (!ip.includes(":") || ip.length > 45) return false;
  if (!/^[0-9a-f:.]+$/i.test(ip)) return false;
  const doubleColons = ip.split("::").length - 1;
  if (doubleColons > 1) return false;
  return true;
}

function normalizeCandidateIp(raw: string): string | null {
  let cleaned = raw.trim().toLowerCase();
  if (!cleaned) return null;

  // Strip optional IPv6 brackets and :port
  if (cleaned.startsWith("[")) {
    const endBracket = cleaned.indexOf("]");
    if (endBracket === -1) return null;
    cleaned = cleaned.slice(1, endBracket);
  } else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d{1,5}$/.test(cleaned)) {
    cleaned = cleaned.slice(0, cleaned.lastIndexOf(":"));
  }

  // Strip zone ID if present (e.g. %eth0)
  const zoneIndex = cleaned.indexOf("%");
  if (zoneIndex !== -1) {
    cleaned = cleaned.slice(0, zoneIndex);
  }

  // Unwrap IPv4-mapped IPv6 addresses
  if (cleaned.startsWith("::ffff:")) {
    const v4Candidate = cleaned.slice(7);
    if (isValidIpv4(v4Candidate)) {
      return v4Candidate;
    }
  }

  if (isValidIpv4(cleaned) || isValidIpv6(cleaned)) {
    return cleaned;
  }
  return null;
}

/**
 * Extracts and normalizes a client IP strictly from gateway-managed headers.
 * Never reads IP addresses from request bodies or unverified CDN headers unless
 * explicitly enabled for an upstream Cloudflare proxy (`DATARA_TRUST_CF_HEADER=true`).
 */
function extractTrustedClientIp(req: Request): string | null {
  if (Deno.env.get("DATARA_TRUST_CF_HEADER") === "true") {
    const cfIp = req.headers.get("cf-connecting-ip");
    if (cfIp) {
      const normalized = normalizeCandidateIp(cfIp);
      if (normalized) return normalized;
    }
  }

  const realIp = req.headers.get("x-real-ip");
  if (realIp) {
    const normalized = normalizeCandidateIp(realIp);
    if (normalized) return normalized;
  }

  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    // Use rightmost entry appended by the gateway/reverse proxy
    const segments = xff
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    for (let i = segments.length - 1; i >= 0; i--) {
      const normalized = normalizeCandidateIp(segments[i]);
      if (normalized) return normalized;
    }
  }

  return null;
}

async function computeHmacSha256Hex(
  secret: string,
  domainPrefix: "ip:" | "email:",
  normalizedValue: string
): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`${domainPrefix}${normalizedValue}`)
  );
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function readBoundedTextBody(
  req: Request,
  maxBytes: number
): Promise<{ text: string | null; tooLarge: boolean }> {
  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (!Number.isNaN(declaredLength) && declaredLength > maxBytes) {
      return { text: null, tooLarge: true };
    }
  }

  if (!req.body) {
    return { text: "", tooLarge: false };
  }

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        try {
          await reader.cancel();
        } catch {
          // ignore stream cancel error
        }
        return { text: null, tooLarge: true };
      }
      chunks.push(value);
    }
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { text: new TextDecoder().decode(combined), tooLarge: false };
}

function resolveServiceCredential(): string {
  const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS")?.trim();
  if (secretKeysRaw) {
    try {
      const parsed = JSON.parse(secretKeysRaw);
      if (parsed && typeof parsed === "object" && typeof parsed.default === "string") {
        const trimmedDefault = parsed.default.trim();
        if (trimmedDefault) return trimmedDefault;
      }
      if (Array.isArray(parsed) && typeof parsed[0] === "string" && parsed[0].trim()) {
        return parsed[0].trim();
      }
    } catch {
      const firstKey = secretKeysRaw.split(",")[0]?.trim();
      if (firstKey) return firstKey;
    }
  }

  const directSecret = Deno.env.get("SUPABASE_SECRET_KEY")?.trim();
  if (directSecret) return directSecret;

  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim();
  if (serviceRoleKey) return serviceRoleKey;

  return Deno.env.get("SUPABASE_INTERNAL_SECRET_KEY")?.trim() || "";
}

function validateOptionalString(
  raw: unknown,
  fieldLabel: string,
  fieldErrors: Record<string, string>
): string | null | undefined {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== "string") {
    fieldErrors[fieldLabel] = `${fieldLabel} must be a string.`;
    return undefined;
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

Deno.serve(async (req: Request): Promise<Response> => {
  const allowedOrigins = parseAllowedOrigins(
    Deno.env.get("DATARA_ALLOWED_ORIGINS")
  );
  const requestOrigin = req.headers.get("origin");
  let corsOrigin: string | null = null;

  if (requestOrigin !== null) {
    if (!allowedOrigins.has(requestOrigin)) {
      return jsonResponse(
        403,
        { error: "Origin not allowed.", code: "ORIGIN_NOT_ALLOWED" },
        buildCorsHeaders(null)
      );
    }
    corsOrigin = requestOrigin;
  }

  const corsHeaders = buildCorsHeaders(corsOrigin);

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse(
      405,
      { error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" },
      { ...corsHeaders, Allow: "POST, OPTIONS" }
    );
  }

  const contentType = (req.headers.get("content-type") || "").toLowerCase();
  if (!contentType.includes("application/json")) {
    return jsonResponse(
      415,
      { error: "Content-Type must be application/json.", code: "UNSUPPORTED_MEDIA_TYPE" },
      corsHeaders
    );
  }

  const { text: rawBody, tooLarge } = await readBoundedTextBody(
    req,
    MAX_REQUEST_BYTES
  );
  if (tooLarge) {
    return jsonResponse(
      413,
      { error: "Request body exceeds maximum allowed size.", code: "PAYLOAD_TOO_LARGE" },
      corsHeaders
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawBody || "");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonResponse(
        400,
        { error: "Request body must be a JSON object.", code: "INVALID_JSON" },
        corsHeaders
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse(
      400,
      { error: "Malformed JSON request body.", code: "INVALID_JSON" },
      corsHeaders
    );
  }

  for (const key of Object.keys(body)) {
    if (!ALLOWED_INPUT_KEYS.has(key)) {
      return jsonResponse(
        400,
        {
          error: `Field "${key}" is not allowed in enquiry submissions.`,
          code: "VALIDATION_ERROR",
        },
        corsHeaders
      );
    }
  }

  // Honeypot check: silently accept without inserting or logging contents
  const honeypotValue = body.website;
  if (
    honeypotValue !== undefined &&
    honeypotValue !== null &&
    (typeof honeypotValue !== "string" || honeypotValue.trim().length > 0)
  ) {
    return jsonResponse(200, GENERIC_SUCCESS_BODY, corsHeaders);
  }

  const fieldErrors: Record<string, string> = {};

  const enquiryType = ALLOWED_CHARS_TEXT(body.enquiry_type);
  if (!enquiryType || !ALLOWED_ENQUIRY_TYPES.has(enquiryType)) {
    fieldErrors.enquiry_type = "Enquiry type must be 'contact' or 'sponsorship'.";
  }

  const name = ALLOWED_CHARS_TEXT(body.name);
  if (name === null) {
    fieldErrors.name = "Name is required.";
  } else if (name.length < 2 || name.length > 120) {
    fieldErrors.name = "Name must be between 2 and 120 characters.";
  }

  const emailRaw = ALLOWED_CHARS_TEXT(body.email);
  const email = emailRaw ? emailRaw.toLowerCase() : null;
  if (!email) {
    fieldErrors.email = "Email address is required.";
  } else if (email.length > 255 || !EMAIL_REGEX.test(email)) {
    fieldErrors.email = "Please provide a valid email address (max 255 characters).";
  }

  const phone = validateOptionalString(body.phone, "phone", fieldErrors);
  if (typeof phone === "string" && (phone.length < 7 || phone.length > 30)) {
    fieldErrors.phone = "Phone number must be between 7 and 30 characters when provided.";
  }

  const orgA = validateOptionalString(body.organisation, "organisation", fieldErrors);
  const orgB = validateOptionalString(
    body.organization_name,
    "organization_name",
    fieldErrors
  );
  let organizationName: string | null = null;
  if (orgA !== undefined && orgB !== undefined) {
    if (orgA && orgB && orgA !== orgB) {
      fieldErrors.organisation = "Conflicting organization values supplied.";
    } else {
      organizationName = orgB || orgA || null;
    }
  }
  if (organizationName && organizationName.length > 200) {
    fieldErrors.organisation = "Organisation name must not exceed 200 characters.";
  }
  if (
    enquiryType === "sponsorship" &&
    (!organizationName || organizationName.length < 2)
  ) {
    fieldErrors.organisation =
      "Organisation name (at least 2 characters) is required for sponsorship enquiries.";
  }

  const subject = validateOptionalString(body.subject, "subject", fieldErrors);
  if (typeof subject === "string" && subject.length > 200) {
    fieldErrors.subject = "Subject must not exceed 200 characters.";
  }

  const sponsorshipInterest = validateOptionalString(
    body.sponsorship_interest,
    "sponsorship_interest",
    fieldErrors
  );
  if (typeof sponsorshipInterest === "string" && sponsorshipInterest.length > 150) {
    fieldErrors.sponsorship_interest =
      "Sponsorship interest must not exceed 150 characters.";
  }

  const message = ALLOWED_CHARS_TEXT(body.message);
  if (message === null) {
    fieldErrors.message = "Message is required.";
  } else if (message.length < 10 || message.length > 4000) {
    fieldErrors.message = "Message must be between 10 and 4000 characters.";
  }

  const rawSourcePage = validateOptionalString(
    body.source_page,
    "source_page",
    fieldErrors
  );
  const sourcePage =
    typeof rawSourcePage === "string" && ALLOWED_SOURCE_PAGES.has(rawSourcePage)
      ? rawSourcePage
      : null;

  if (Object.keys(fieldErrors).length > 0) {
    return jsonResponse(
      400,
      {
        error: "Please review your enquiry details and try again.",
        code: "VALIDATION_ERROR",
        fieldErrors,
      },
      corsHeaders
    );
  }

  const hmacSecret = (Deno.env.get("DATARA_ENQUIRY_HMAC_SECRET") || "").trim();
  const supabaseUrl = (Deno.env.get("SUPABASE_URL") || "").trim();
  const serviceCredential = resolveServiceCredential();

  if (hmacSecret.length < 32 || !supabaseUrl || !serviceCredential) {
    console.error("[submit-datara-enquiry] required server configuration missing");
    return jsonResponse(
      500,
      {
        error: "Enquiry service is temporarily unavailable.",
        code: "SERVICE_UNAVAILABLE",
      },
      corsHeaders
    );
  }

  const trustedClientIp = extractTrustedClientIp(req);
  if (!trustedClientIp) {
    return jsonResponse(
      400,
      {
        error: "Unable to verify request origin address.",
        code: "UNTRUSTED_CLIENT_IP",
      },
      corsHeaders
    );
  }

  let clientIpHash: string;
  let clientEmailHash: string;
  try {
    [clientIpHash, clientEmailHash] = await Promise.all([
      computeHmacSha256Hex(hmacSecret, "ip:", trustedClientIp),
      computeHmacSha256Hex(hmacSecret, "email:", email!),
    ]);
  } catch {
    console.error("[submit-datara-enquiry] failed to compute request fingerprint");
    return jsonResponse(
      500,
      {
        error: "Enquiry service is temporarily unavailable.",
        code: "INTERNAL_ERROR",
      },
      corsHeaders
    );
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceCredential, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const { data, error } = await supabaseAdmin.rpc("datara_submit_enquiry", {
    p_enquiry_type: enquiryType,
    p_name: name,
    p_email: email,
    p_phone: phone ?? null,
    p_organization_name: organizationName,
    p_subject: subject ?? null,
    p_sponsorship_interest: sponsorshipInterest ?? null,
    p_message: message,
    p_source_page: sourcePage,
    p_client_ip_hash: clientIpHash,
    p_client_email_hash: clientEmailHash,
  });

  if (error) {
    if (error.code === "22023") {
      return jsonResponse(
        400,
        {
          error: error.message || "Invalid enquiry submission.",
          code: "VALIDATION_ERROR",
        },
        corsHeaders
      );
    }
    console.error(`[submit-datara-enquiry] rpc failed code=${error.code || "unknown"}`);
    return jsonResponse(
      500,
      {
        error: "Unable to submit your enquiry right now. Please try again later.",
        code: "SUBMISSION_FAILED",
      },
      corsHeaders
    );
  }

  const result = Array.isArray(data) ? data[0] : data;
  if (!result || result.rate_limited === true || result.accepted !== true) {
    return jsonResponse(
      429,
      {
        error: "Too many submissions received recently. Please wait and try again later.",
        code: "RATE_LIMITED",
      },
      corsHeaders
    );
  }

  console.info(`[submit-datara-enquiry] accepted enquiry_type=${enquiryType}`);
  return jsonResponse(200, GENERIC_SUCCESS_BODY, corsHeaders);
});
