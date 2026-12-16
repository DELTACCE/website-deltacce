#!/usr/bin/env node
/**
 * Idempotent LOCAL-ONLY seeder for "DATARA General Event Showcase".
 *
 * Purpose:
 *   Creates one complete, realistic, TEST-ONLY draft General Event inside the
 *   DATARA Event Builder covering all 26 section types in builderSchema.js,
 *   all 4 Card Collection layouts (poster, horizontal, featured, compact),
 *   all 5 card action types (none, external_url, registration_url, section_link,
 *   detail_page), and one fully populated Individual Card Detail Page (10 sections)
 *   plus clean staged demo assets uploaded exclusively to `datara-private-staging`.
 *
 * Safety Guarantees:
 *   - LOCAL Supabase only (refuses non-local URLs).
 *   - Reads local credentials at runtime from `npx supabase status -o json`
 *     or SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY env vars (no hardcoded keys).
 *   - Showcase event & page remain strictly `status = 'draft'`, `is_featured = false`.
 *   - Never touches the 5 real events or existing source tables.
 *   - Never writes demo files into `datara-public-media`.
 *   - Fails fast if deterministic IDs or showcase slug belong to another event.
 *
 * Usage:
 *   node supabase/seed_datara_showcase_event.js
 *   node supabase/seed_datara_showcase_event.js --cleanup
 *   node supabase/seed_datara_showcase_event.js --disposable-verify
 */

const path = require('node:path');
const zlib = require('node:zlib');
const { execFileSync, execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const repoRoot = path.resolve(__dirname, '..');
const frontendRequire = createRequire(path.join(repoRoot, 'frontend', 'package.json'));
const { createClient } = frontendRequire('@supabase/supabase-js');

const DEFAULT_TARGET = Object.freeze({
  slug: 'datara-general-event-showcase',
  eventId: '00000000-0000-4027-9100-000000000201',
  pageId: '00000000-0000-4027-9100-000000000202',
  sectionPrefix: '00000000-0000-4027-9101-',
  itemPrefix: '00000000-0000-4027-9102-',
  detailSectionPrefix: '00000000-0000-4027-9103-',
  customMediaPrefix: '00000000-0000-4027-9104-',
  title: 'DATARA General Event Showcase',
});

const DISPOSABLE_VERIFY_TARGET = Object.freeze({
  slug: 'verify-datara-showcase-seeder',
  eventId: '00000000-0000-4027-9800-000000000201',
  pageId: '00000000-0000-4027-9800-000000000202',
  sectionPrefix: '00000000-0000-4027-9801-',
  itemPrefix: '00000000-0000-4027-9802-',
  detailSectionPrefix: '00000000-0000-4027-9803-',
  customMediaPrefix: '00000000-0000-4027-9804-',
  title: 'DATARA Disposable Seeder Verify Fixture',
});

let activeTarget = DEFAULT_TARGET;
let SHOWCASE_SLUG = activeTarget.slug;
let SHOWCASE_EVENT_ID = activeTarget.eventId;
let SHOWCASE_PAGE_ID = activeTarget.pageId;
const STAGING_BUCKET = 'datara-private-staging';

function setActiveTarget(target) {
  activeTarget = target;
  SHOWCASE_SLUG = target.slug;
  SHOWCASE_EVENT_ID = target.eventId;
  SHOWCASE_PAGE_ID = target.pageId;
}

function sectionUuid(num) {
  return `${activeTarget.sectionPrefix}${String(num).padStart(12, '0')}`;
}

function itemUuid(num) {
  return `${activeTarget.itemPrefix}${String(num).padStart(12, '0')}`;
}

function detailSectionUuid(num) {
  return `${activeTarget.detailSectionPrefix}${String(num).padStart(12, '0')}`;
}

function customMediaUuid(num) {
  return `${activeTarget.customMediaPrefix}${String(num).padStart(12, '0')}`;
}

// ============================================================================
// Pure-Node Demo Asset Generators (PNG, MP4, PDF) — No External Dependencies
// ============================================================================

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function createBrandedPng(width, height, primaryRgb, accentRgb, stripeRgb) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rowStride = 1 + width * 4;
  const raw = Buffer.alloc(rowStride * height);
  const border = Math.max(4, Math.floor(Math.min(width, height) * 0.03));

  for (let y = 0; y < height; y += 1) {
    const rowStart = y * rowStride;
    raw[rowStart] = 0; // filter None
    const isBorderY = y < border || y >= height - border;
    const band = Math.floor((y / height) * 5);

    for (let x = 0; x < width; x += 1) {
      const px = rowStart + 1 + x * 4;
      const isBorderX = x < border || x >= width - border;
      let rgb = primaryRgb;
      if (isBorderX || isBorderY) {
        rgb = [20, 9, 30]; // DATARA ink border
      } else if ((band === 1 || band === 3) && x > width * 0.12 && x < width * 0.88) {
        rgb = band === 1 ? accentRgb : stripeRgb;
      } else if (((Math.floor(x / 32) + Math.floor(y / 32)) % 2) === 0) {
        rgb = [
          Math.min(255, primaryRgb[0] + 18),
          Math.min(255, primaryRgb[1] + 18),
          Math.min(255, primaryRgb[2] + 18),
        ];
      }
      raw[px] = rgb[0];
      raw[px + 1] = rgb[1];
      raw[px + 2] = rgb[2];
      raw[px + 3] = 255;
    }
  }

  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function box(type, payload) {
  const size = 8 + payload.length;
  const header = Buffer.alloc(8);
  header.writeUInt32BE(size, 0);
  header.write(type, 4, 4, 'ascii');
  return Buffer.concat([header, payload]);
}

function fullBox(type, version, flags, payload) {
  const vf = Buffer.alloc(4);
  vf[0] = version;
  vf[1] = (flags >> 16) & 0xff;
  vf[2] = (flags >> 8) & 0xff;
  vf[3] = flags & 0xff;
  return box(type, Buffer.concat([vf, payload]));
}

/**
 * Generates a valid, self-contained 1-second 16x16 H.264 Baseline MP4 buffer
 * so browser HTML5 <video> elements and Supabase Storage MIME inspection
 * accept it cleanly without external media tools.
 */
function createValidMp4Buffer() {
  const sps = Buffer.from('6742c00ad90441e880000003008000001e078a1550', 'hex');
  const pps = Buffer.from('68ce3880', 'hex');
  // Valid IDR slice (1 macroblock 16x16 I_PCM solid frame)
  const nalUnit = Buffer.from(
    '65888421a0000000' + '80'.repeat(256) + '10'.repeat(128),
    'hex'
  );
  const mdatPayload = Buffer.alloc(4 + nalUnit.length);
  mdatPayload.writeUInt32BE(nalUnit.length, 0);
  nalUnit.copy(mdatPayload, 4);

  const ftyp = box('ftyp', Buffer.from('isom\x00\x00\x02\x00isomiso2avc1mp41', 'binary'));

  const mvhdPayload = Buffer.alloc(96);
  mvhdPayload.writeUInt32BE(1000, 12); // timescale
  mvhdPayload.writeUInt32BE(2000, 16); // duration (2s)
  mvhdPayload.writeUInt32BE(0x00010000, 20); // rate 1.0
  mvhdPayload.writeUInt16BE(0x0100, 24); // volume 1.0
  mvhdPayload.writeUInt32BE(0x00010000, 36); // identity matrix
  mvhdPayload.writeUInt32BE(0x00010000, 52);
  mvhdPayload.writeUInt32BE(0x40000000, 68);
  mvhdPayload.writeUInt32BE(2, 92); // next_track_ID

  const tkhdPayload = Buffer.alloc(80);
  tkhdPayload.writeUInt32BE(1, 12); // track_ID
  tkhdPayload.writeUInt32BE(2000, 20); // duration
  tkhdPayload.writeUInt32BE(0x00010000, 36);
  tkhdPayload.writeUInt32BE(0x00010000, 52);
  tkhdPayload.writeUInt32BE(0x40000000, 68);
  tkhdPayload.writeUInt32BE(16 << 16, 72); // width 16.0
  tkhdPayload.writeUInt32BE(16 << 16, 76); // height 16.0

  const mdhdPayload = Buffer.alloc(20);
  mdhdPayload.writeUInt32BE(1000, 8);
  mdhdPayload.writeUInt32BE(2000, 12);
  mdhdPayload.writeUInt16BE(0x55c4, 16);

  const hdlr = fullBox(
    'hdlr',
    0,
    0,
    Buffer.concat([Buffer.alloc(4), Buffer.from('vide', 'ascii'), Buffer.alloc(12), Buffer.from('VideoHandler\0', 'ascii')])
  );

  const vmhd = fullBox('vmhd', 0, 1, Buffer.alloc(8));
  const urlBox = fullBox('url ', 0, 1, Buffer.alloc(0));
  const dref = fullBox('dref', 0, 0, Buffer.concat([Buffer.from([0, 0, 0, 1]), urlBox]));
  const dinf = box('dinf', dref);

  const avcC = box(
    'avcC',
    Buffer.concat([
      Buffer.from([1, sps[1], sps[2], sps[3], 0xff, 0xe1]),
      Buffer.from([(sps.length >> 8) & 0xff, sps.length & 0xff]),
      sps,
      Buffer.from([1, (pps.length >> 8) & 0xff, pps.length & 0xff]),
      pps,
    ])
  );

  const avc1Head = Buffer.alloc(78);
  avc1Head.writeUInt16BE(1, 22); // data_reference_index
  avc1Head.writeUInt16BE(16, 32); // width
  avc1Head.writeUInt16BE(16, 34); // height
  avc1Head.writeUInt32BE(0x00480000, 36); // horizres 72dpi
  avc1Head.writeUInt32BE(0x00480000, 40); // vertres 72dpi
  avc1Head.writeUInt16BE(1, 48); // frame_count
  avc1Head.writeUInt16BE(0x0018, 74); // depth 24
  avc1Head.writeInt16BE(-1, 76); // predefined
  const avc1 = box('avc1', Buffer.concat([avc1Head, avcC]));
  const stsd = fullBox('stsd', 0, 0, Buffer.concat([Buffer.from([0, 0, 0, 1]), avc1]));
  const stts = fullBox('stts', 0, 0, Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 7, 0xd0]));
  const stsc = fullBox('stsc', 0, 0, Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]));
  const stsz = fullBox('stsz', 0, 0, Buffer.concat([Buffer.alloc(4), Buffer.from([0, 0, 0, 1]), Buffer.from([(mdatPayload.length >>> 24) & 0xff, (mdatPayload.length >>> 16) & 0xff, (mdatPayload.length >>> 8) & 0xff, mdatPayload.length & 0xff])]));

  const moovSizeWithoutOffsets =
    ftyp.length + 8 + mdatPayload.length;
  const stcoPlaceholder = fullBox('stco', 0, 0, Buffer.from([0, 0, 0, 1, 0, 0, 0, 0]));
  const mdat = box('mdat', mdatPayload);

  function buildMoov(chunkOffset) {
    const stcoPayload = Buffer.alloc(8);
    stcoPayload.writeUInt32BE(1, 0);
    stcoPayload.writeUInt32BE(chunkOffset, 4);
    const stco = fullBox('stco', 0, 0, stcoPayload);
    const stbl = box('stbl', Buffer.concat([stsd, stts, stsc, stsz, stco]));
    const minf = box('minf', Buffer.concat([vmhd, dinf, stbl]));
    const mdia = box('mdia', Buffer.concat([fullBox('mdhd', 0, 0, mdhdPayload), hdlr, minf]));
    const trak = box('trak', Buffer.concat([fullBox('tkhd', 0, 3, tkhdPayload), mdia]));
    return box('moov', Buffer.concat([fullBox('mvhd', 0, 0, mvhdPayload), trak]));
  }

  const dummyMoov = buildMoov(0);
  const chunkOffset = ftyp.length + dummyMoov.length + 8;
  const moov = buildMoov(chunkOffset);
  void moovSizeWithoutOffsets;
  void stcoPlaceholder;
  return Buffer.concat([ftyp, moov, mdat]);
}

function createPdfBuffer(title, lines) {
  const escaped = [title, '', ...lines].map((line) =>
    String(line).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
  );
  let y = 740;
  const textOps = ['BT', '/F1 16 Tf', `56 ${y} Td`, `(${escaped[0]}) Tj`, '/F1 11 Tf'];
  for (let i = 1; i < escaped.length; i += 1) {
    y -= 20;
    textOps.push(`0 -20 Td (${escaped[i]}) Tj`);
  }
  textOps.push('ET');
  const streamBody = `${textOps.join('\n')}\n`;

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamBody, 'ascii')} >>\nstream\n${streamBody}endstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let out = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(out, 'ascii'));
    out += obj;
  }
  const xrefPos = Buffer.byteLength(out, 'ascii');
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    out += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(out, 'ascii');
}

// ============================================================================
// Local Supabase Resolution & Safety Check
// ============================================================================

function resolveLocalSupabaseConfig() {
  let url = process.env.SUPABASE_URL || '';
  let serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

  if (!url || !serviceKey) {
    const cli = process.platform === 'win32' ? 'npx.cmd supabase status -o json' : 'npx supabase status -o json';
    const raw = execSync(cli, { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    const parsed = JSON.parse(raw);
    url = url || parsed.API_URL;
    serviceKey = serviceKey || parsed.SERVICE_ROLE_KEY;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error(`Invalid Supabase URL resolved: ${url}`);
  }

  if (!['127.0.0.1', 'localhost'].includes(parsedUrl.hostname)) {
    throw new Error(
      `REFUSING TO RUN against non-local host "${parsedUrl.hostname}". Showcase seeding is restricted strictly to local Supabase.`
    );
  }

  if (!serviceKey) {
    throw new Error('Could not resolve local Supabase service role key.');
  }

  return { url, serviceKey };
}

async function uploadStagingFile(supabase, storagePath, buffer, contentType) {
  const { error } = await supabase.storage.from(STAGING_BUCKET).upload(storagePath, buffer, {
    contentType,
    upsert: true,
  });
  if (error) {
    throw new Error(`Failed staging upload for ${storagePath}: ${error.message}`);
  }
  return {
    bucket: STAGING_BUCKET,
    path: storagePath,
    mimeType: contentType,
    fileSizeBytes: buffer.length,
  };
}

// ============================================================================
// Showcase Definition Builder (All 26 Section Types + 4 Layouts + 5 Actions)
// ============================================================================

async function uploadShowcaseAssets(supabase) {
  const heroSecId = sectionUuid(1);
  const bannerSecId = sectionUuid(3);
  const imageTextSecId = sectionUuid(4);
  const textImageSecId = sectionUuid(5);
  const videoSecId = sectionUuid(19);
  const carouselSecId = sectionUuid(20);
  const downloadsSecId = sectionUuid(24);
  const detailHeroId = detailSectionUuid(1);

  const eventPosterPath = `events/${SHOWCASE_EVENT_ID}/poster/showcase-event-poster.png`;
  await uploadStagingFile(
    supabase,
    eventPosterPath,
    createBrandedPng(800, 1000, [91, 30, 132], [245, 225, 27], [230, 28, 122]),
    'image/png'
  );

  // Hero media slots
  const heroLandscape = `event-sections/${heroSecId}/landscape_banner/showcase-hero-16x9.png`;
  const heroPortrait = `event-sections/${heroSecId}/portrait_banner/showcase-hero-9x16.png`;
  const heroFallback = `event-sections/${heroSecId}/media/showcase-hero-poster.png`;
  await uploadStagingFile(
    supabase,
    heroLandscape,
    createBrandedPng(1280, 720, [72, 17, 109], [245, 225, 27], [230, 28, 122]),
    'image/png'
  );
  await uploadStagingFile(
    supabase,
    heroPortrait,
    createBrandedPng(540, 960, [91, 30, 132], [230, 28, 122], [245, 225, 27]),
    'image/png'
  );
  await uploadStagingFile(
    supabase,
    heroFallback,
    createBrandedPng(900, 1200, [106, 36, 150], [245, 225, 27], [255, 253, 246]),
    'image/png'
  );

  // Content media sections
  const bannerLandscape = `event-sections/${bannerSecId}/landscape_banner/showcase-callout-banner.png`;
  const imageTextMedia = `event-sections/${imageTextSecId}/media/showcase-image-text.png`;
  const textImageMedia = `event-sections/${textImageSecId}/media/showcase-text-image.png`;
  await uploadStagingFile(
    supabase,
    bannerLandscape,
    createBrandedPng(1200, 500, [91, 30, 132], [230, 28, 122], [245, 225, 27]),
    'image/png'
  );
  await uploadStagingFile(
    supabase,
    imageTextMedia,
    createBrandedPng(800, 600, [230, 28, 122], [245, 225, 27], [91, 30, 132]),
    'image/png'
  );
  await uploadStagingFile(
    supabase,
    textImageMedia,
    createBrandedPng(800, 600, [245, 225, 27], [91, 30, 132], [230, 28, 122]),
    'image/png'
  );

  // Video & Downloads
  const videoPath = `event-sections/${videoSecId}/media/showcase-teaser.mp4`;
  const pdfPath = `event-sections/${downloadsSecId}/media/showcase-handbook.pdf`;
  await uploadStagingFile(supabase, videoPath, createValidMp4Buffer(), 'video/mp4');
  await uploadStagingFile(
    supabase,
    pdfPath,
    createPdfBuffer('DATARA General Event Showcase - Handbook (Test Fixture)', [
      'Event Date: 24 January 2027 (IST)',
      'Venue: Christ College of Engineering, Irinjalakuda',
      'Status: Draft Preview Showcase Only (Non-Public)',
      'Includes: Track Overview, Sprint Schedule, and Participant Guidelines',
    ]),
    'application/pdf'
  );

  // Canonical carousel section fallback image
  const carouselFallbackPath = `event-sections/${carouselSecId}/media/carousel-fallback.png`;
  await uploadStagingFile(
    supabase,
    carouselFallbackPath,
    createBrandedPng(1000, 560, [91, 30, 132], [245, 225, 27], [230, 28, 122]),
    'image/png'
  );

  const uploadCustomSlot = async (cmNum, slot, fileName, buffer) => {
    const id = customMediaUuid(cmNum);
    const storagePath = `builder-custom-media/${id}/${slot}/${fileName}`;
    const uploaded = await uploadStagingFile(supabase, storagePath, buffer, 'image/png');
    return {
      id,
      slot,
      ...uploaded,
    };
  };

  // Custom Carousel slides & Gallery images (normalized builder-custom-media paths)
  const palette = [
    [[91, 30, 132], [245, 225, 27], [230, 28, 122]],
    [[230, 28, 122], [255, 253, 246], [91, 30, 132]],
    [[44, 15, 71], [245, 225, 27], [176, 132, 232]],
  ];
  const customGallery = [];
  const customCarousel = [];
  for (let i = 0; i < 3; i += 1) {
    const [p, a, s] = palette[i];
    customGallery.push(
      await uploadCustomSlot(9 + i, 'image', `highlight-${i + 1}.png`, createBrandedPng(800, 600, a, s, p))
    );
    customCarousel.push(
      await uploadCustomSlot(12 + i, 'slide', `slide-${i + 1}.png`, createBrandedPng(1000, 560, p, a, s))
    );
  }

  // Custom Artists, Awards, Awardees, Partners (normalized builder-custom-media paths)
  const customArtists = {
    a1Portrait: await uploadCustomSlot(
      1,
      'photo',
      'artist-kiran-portrait.png',
      createBrandedPng(600, 800, [91, 30, 132], [245, 225, 27], [230, 28, 122])
    ),
    a1Banner: await uploadCustomSlot(
      2,
      'banner',
      'artist-kiran-banner.png',
      createBrandedPng(1280, 720, [20, 9, 30], [230, 28, 122], [245, 225, 27])
    ),
    a2Portrait: await uploadCustomSlot(
      3,
      'photo',
      'artist-meera-portrait.png',
      createBrandedPng(600, 800, [230, 28, 122], [255, 253, 246], [91, 30, 132])
    ),
    a2Banner: await uploadCustomSlot(
      4,
      'banner',
      'artist-meera-banner.png',
      createBrandedPng(1280, 720, [91, 30, 132], [245, 225, 27], [20, 9, 30])
    ),
  };

  const customAwards = [
    await uploadCustomSlot(
      5,
      'badge',
      'award-badge-1.png',
      createBrandedPng(320, 320, [245, 225, 27], [91, 30, 132], [230, 28, 122])
    ),
    await uploadCustomSlot(
      6,
      'badge',
      'award-badge-2.png',
      createBrandedPng(320, 320, [230, 28, 122], [245, 225, 27], [91, 30, 132])
    ),
  ];

  const customAwardees = [
    await uploadCustomSlot(
      7,
      'photo',
      'awardee-1.png',
      createBrandedPng(600, 800, [72, 17, 109], [245, 225, 27], [255, 253, 246])
    ),
    await uploadCustomSlot(
      8,
      'photo',
      'awardee-2.png',
      createBrandedPng(600, 800, [145, 32, 102], [245, 225, 27], [255, 253, 246])
    ),
  ];

  const customPartners = [
    await uploadCustomSlot(
      15,
      'logo',
      'partner-1.png',
      createBrandedPng(480, 240, [255, 253, 246], [91, 30, 132], [245, 225, 27])
    ),
    await uploadCustomSlot(
      16,
      'logo',
      'partner-2.png',
      createBrandedPng(480, 240, [244, 239, 248], [230, 28, 122], [91, 30, 132])
    ),
    await uploadCustomSlot(
      17,
      'logo',
      'partner-3.png',
      createBrandedPng(480, 240, [255, 248, 220], [20, 9, 30], [245, 225, 27])
    ),
  ];

  // Card item images (cards 1..8 have images; cards 9..12 are compact)
  const cardImagePaths = {};
  for (let i = 1; i <= 8; i += 1) {
    const cid = itemUuid(i);
    const imgPath = `event-section-items/${cid}/image/card-${i}.png`;
    const [p, a, s] = palette[(i - 1) % palette.length];
    await uploadStagingFile(supabase, imgPath, createBrandedPng(800, 450, p, a, s), 'image/png');
    cardImagePaths[i] = imgPath;
  }

  // Detail Page Hero + Detail Gallery custom media assets
  const detailHeroPath = `event-item-sections/${detailHeroId}/media/detail-hero.png`;
  await uploadStagingFile(supabase, detailHeroPath, createBrandedPng(1200, 675, [91, 30, 132], [230, 28, 122], [245, 225, 27]), 'image/png');
  const customDetailGallery = [
    await uploadCustomSlot(
      18,
      'image',
      'lab-pod-1.png',
      createBrandedPng(800, 600, [245, 225, 27], [91, 30, 132], [230, 28, 122])
    ),
    await uploadCustomSlot(
      19,
      'image',
      'lab-pod-2.png',
      createBrandedPng(800, 600, [72, 17, 109], [255, 253, 246], [230, 28, 122])
    ),
  ];

  const customMediaAssets = [
    customArtists.a1Portrait,
    customArtists.a1Banner,
    customArtists.a2Portrait,
    customArtists.a2Banner,
    ...customAwards,
    ...customAwardees,
    ...customGallery,
    ...customCarousel,
    ...customPartners,
    ...customDetailGallery,
  ];

  return {
    eventPosterPath,
    heroLandscape,
    heroPortrait,
    heroFallback,
    bannerLandscape,
    imageTextMedia,
    textImageMedia,
    videoPath,
    pdfPath,
    carouselFallbackPath,
    customArtists,
    customAwards,
    customAwardees,
    customGallery,
    customCarousel,
    customPartners,
    customDetailGallery,
    customMediaAssets,
    cardImagePaths,
    detailHeroPath,
  };
}

function buildShowcaseRecords(assets) {
  const faqSectionId = sectionUuid(17);
  const regSectionId = sectionUuid(22);
  const instrSectionId = sectionUuid(25);

  const posterCollectionId = sectionUuid(26);
  const horizontalCollectionId = sectionUuid(27);
  const featuredCollectionId = sectionUuid(28);
  const compactCollectionId = sectionUuid(29);

  const sections = [
    {
      id: sectionUuid(1),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'hero',
      eyebrow: 'Showcase Blueprint · Test Only',
      heading: 'DATARA General Event Showcase',
      subheading: 'Complete interactive reference page demonstrating all 26 Event Builder section types, 4 card collection layouts, and nested detail pages.',
      content:
        'Welcome to the DATARA General Event Showcase at Christ College of Engineering, Irinjalakuda. This unpublished test event demonstrates every supported Event Builder module—narrative content, interactive carousels, video, custom directories, card layouts, and independent track detail pages.',
      media_bucket: STAGING_BUCKET,
      media_path: assets.heroFallback,
      media_alt: 'DATARA General Event Showcase fallback poster',
      landscape_banner_bucket: STAGING_BUCKET,
      landscape_banner_path: assets.heroLandscape,
      landscape_banner_alt: 'DATARA General Event Showcase 16:9 widescreen hero banner',
      portrait_banner_bucket: STAGING_BUCKET,
      portrait_banner_path: assets.heroPortrait,
      portrait_banner_alt: 'DATARA General Event Showcase 9:16 mobile portrait banner',
      layout_config: { variant: 'default', showBackLink: true, showStatusBadge: true },
      source_config: {},
      section_data: {
        primaryCtaLabel: 'Explore Tracks & Cards',
        primaryCtaUrl: 'https://example.com/datara-showcase/tracks',
        secondaryCtaLabel: 'Download Handbook',
        secondaryCtaUrl: 'https://example.com/datara-showcase/handbook',
      },
      is_visible: true,
      display_order: 1,
      status: 'draft',
    },
    {
      id: sectionUuid(2),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'rich_text',
      eyebrow: '01 · Overview',
      heading: 'About DATARA Showcase Day',
      subheading: 'Full-spectrum campus innovation, design clinics, and builder showcase',
      content:
        'Designed as a one-day showcase experience for DATARA ’27 coordinators, DATARA General Event Showcase combines morning hands-on sprints, midday technical clinics, afternoon prototype critiques, and an evening community showcase.\n\nEvery section below is configured strictly inside the Event Builder workspace using non-public staged test media and isolated custom data so no live public pages or source directories are affected.',
      layout_config: { alignment: 'left' },
      source_config: {},
      section_data: {},
      is_visible: true,
      display_order: 2,
      status: 'draft',
    },
    {
      id: sectionUuid(3),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'banner',
      eyebrow: '02 · Priority Announcement',
      heading: 'Early Prototype Check-In Opens at 09:00 AM IST',
      subheading: 'Main Academic Block Atrium — Registration Desk A',
      content:
        'Registered showcase participants receive an event kit, studio Wi-Fi voucher, and lab bay assignment upon presenting their college photo ID at the check-in desk.',
      landscape_banner_bucket: STAGING_BUCKET,
      landscape_banner_path: assets.bannerLandscape,
      landscape_banner_alt: 'Showcase callout announcement backdrop',
      layout_config: { tone: 'violet' },
      source_config: {},
      section_data: {
        ctaLabel: 'View Participation Checklist',
        ctaUrl: 'https://example.com/datara-showcase/checkin-guide',
      },
      is_visible: true,
      display_order: 3,
      status: 'draft',
    },
    {
      id: sectionUuid(4),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'image_text',
      eyebrow: '03 · Maker Experience',
      heading: 'Studio Pods Designed for Rapid Iteration',
      subheading: 'Collaborative tables, power drops, and rapid mentor reviews',
      content:
        'Teams work inside dedicated 6-seat innovation bays equipped with high-speed power strips, mentor signal flags, and HDMI pitch screens for live afternoon demonstrations.',
      media_bucket: STAGING_BUCKET,
      media_path: assets.imageTextMedia,
      media_alt: 'DATARA Showcase Studio Pod layout graphic',
      layout_config: { imageRatio: '4/3' },
      source_config: {},
      section_data: {
        ctaLabel: 'Explore Sprint Format',
        ctaUrl: 'https://example.com/datara-showcase/studio-pods',
      },
      is_visible: true,
      display_order: 4,
      status: 'draft',
    },
    {
      id: sectionUuid(5),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'text_image',
      eyebrow: '04 · Live Critique',
      heading: 'Direct Feedback from Visiting Engineers & Designers',
      subheading: 'Structured 10-minute walkthroughs at every milestone',
      content:
        'Rather than waiting until final judging, teams meet domain reviewers every two hours to validate architecture decisions, accessibility, and live demo resilience.',
      media_bucket: STAGING_BUCKET,
      media_path: assets.textImageMedia,
      media_alt: 'Live review milestone illustration',
      layout_config: { imageRatio: '4/3' },
      source_config: {},
      section_data: {
        ctaLabel: 'See Review Rubric',
        ctaUrl: 'https://example.com/datara-showcase/rubric',
      },
      is_visible: true,
      display_order: 5,
      status: 'draft',
    },
    {
      id: sectionUuid(6),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'statistics',
      eyebrow: '05 · At a Glance',
      heading: 'Showcase Numbers',
      subheading: 'Capacity, tracks, and campus scale for 24 January 2027',
      content: '',
      layout_config: { columns: 4 },
      source_config: {},
      section_data: {
        stats: [
          { value: '180', label: 'Participant Seats', note: 'Across 4 curated zones' },
          { value: '8 Hrs', label: 'Showcase Window', note: '09:30 AM – 05:30 PM IST' },
          { value: '12', label: 'Interactive Tracks', note: 'All 4 builder card styles' },
          { value: 'Rs. 45K', label: 'Demo Grants', note: 'Prototype & Merit awards' },
        ],
      },
      is_visible: true,
      display_order: 6,
      status: 'draft',
    },
    {
      id: sectionUuid(7),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'quote',
      eyebrow: '06 · Convenor Note',
      heading: '',
      subheading: '',
      content:
        'Great campus events give builders space to experiment boldly, test real assumptions on stage, and leave with clearer craft than they arrived with.',
      layout_config: { tone: 'yellow' },
      source_config: {},
      section_data: {
        author: 'DATARA ’27 Organizing Committee',
        role: 'Christ College of Engineering, Irinjalakuda',
      },
      is_visible: true,
      display_order: 7,
      status: 'draft',
    },
    {
      id: sectionUuid(8),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'custom_info_cards',
      eyebrow: '07 · Highlights',
      heading: 'Three Pillars of the Showcase',
      subheading: 'Custom structured information blocks without full card detail overhead',
      content: '',
      layout_config: { columns: 3 },
      source_config: {},
      section_data: {
        cards: [
          {
            badge: 'Pillar 01',
            title: 'Hands-On Technical Tracks',
            description: 'Focused sprints spanning full-stack prototypes, embedded hardware debugging, and UI architecture.',
          },
          {
            badge: 'Pillar 02',
            title: 'Open Jury Walkthroughs',
            description: 'Transparent live demonstrations in the Main Seminar Hall with real-time Q&A from visiting mentors.',
          },
          {
            badge: 'Pillar 03',
            title: 'Community Recognition',
            description: 'Curated showcase citations and peer choice honours presented during the evening closing assembly.',
          },
        ],
      },
      is_visible: true,
      display_order: 8,
      status: 'draft',
    },
    {
      id: sectionUuid(9),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'event_details',
      eyebrow: '08 · Event Details & Logistics',
      heading: 'Venue, Timing & Participation Facts',
      subheading: 'Confirmed campus logistics in Asia/Kolkata (IST)',
      content:
        'All sessions run inside the Christ College of Engineering campus on Saturday, 24 January 2027. Calendar export links below synchronize automatically with the event start and end timestamps.',
      layout_config: { showCalendarLinks: true, columns: 3 },
      source_config: { mode: 'source', sourceType: 'event' },
      section_data: {
        dateLabel: '24 January 2027',
        timeLabel: '09:30 AM – 05:30 PM',
        venue: 'Christ College of Engineering, Irinjalakuda',
        eligibility: 'Open to Engineering & Design Students',
        teamSize: 'Individual or Teams of 2–3',
        extraFacts: [
          { label: 'Reporting Desk', value: 'Main Block Lobby, 09:00 AM IST' },
          { label: 'Check-In Mode', value: 'Digital Pass + College Photo ID' },
        ],
      },
      is_visible: true,
      display_order: 9,
      status: 'draft',
    },
    {
      id: sectionUuid(10),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'schedule',
      eyebrow: '09 · Programme Schedule',
      heading: 'Full-Day Timeline (24 January 2027)',
      subheading: 'All timings in IST (Asia/Kolkata)',
      content: 'Custom builder schedule isolated from the shared DATARA festival timetable.',
      layout_config: {},
      source_config: { mode: 'custom', sourceType: 'schedules', filterByEvent: true },
      section_data: {
        entries: [
          {
            title: 'Check-In, Kit Distribution & Bay Allocation',
            dateLabel: '24 January 2027',
            timeLabel: '09:00 AM – 09:45 AM',
            venue: 'Main Atrium Desk A',
            speaker: 'Volunteer Coordination Team',
            description: 'Verify college IDs, pick up sprint badges, and settle into assigned workshop bays.',
          },
          {
            title: 'Opening Briefing & Architecture Prompts',
            dateLabel: '24 January 2027',
            timeLabel: '09:45 AM – 10:30 AM',
            venue: 'CCE Auditorium',
            speaker: 'Faculty & Industry Panel',
            description: 'Overview of showcase challenges, judging rubrics, and prototype verification checkpoints.',
          },
          {
            title: 'Guided Innovation Sprint & Hardware Clinics',
            dateLabel: '24 January 2027',
            timeLabel: '10:30 AM – 03:30 PM',
            venue: 'Innovation Sandbox Labs 1 & 2',
            speaker: 'Visiting Mentors',
            description: 'Focused build sprint with scheduled 12:30 PM networking lunch break and mentor check-ins.',
          },
          {
            title: 'Live Stage Demos & Recognition Ceremony',
            dateLabel: '24 January 2027',
            timeLabel: '03:45 PM – 05:30 PM',
            venue: 'CCE Auditorium',
            speaker: 'Showcase Jury & Invited Guests',
            description: 'Top finalist demos on the main projection screen followed by certificates and merit awards.',
          },
        ],
      },
      is_visible: true,
      display_order: 10,
      status: 'draft',
    },
    {
      id: sectionUuid(11),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'speakers_guests',
      eyebrow: '10 · Speakers & Mentors',
      heading: 'Visiting Mentors & Session Leads',
      subheading: 'Engineering practitioners, design leads, and community educators',
      content: '',
      layout_config: { columns: 3 },
      source_config: { mode: 'custom' },
      section_data: {
        speakers: [
          {
            name: 'Ananya Menon',
            role: 'Principal Product Designer',
            organization: 'Southbridge Studio',
            topic: 'Designing Accessible Campus Interfaces',
            timeLabel: '10:45 AM – 11:30 AM IST',
            bio: 'Focuses on contrast-first design systems, rapid prototyping workflows, and responsive layouts.',
          },
          {
            name: 'Rohan Kurian',
            role: 'Systems Architect',
            organization: 'Cloudline Labs',
            topic: 'Resilient Event-Driven Apps Under Load',
            timeLabel: '11:45 AM – 12:30 PM IST',
            bio: 'Works on PostgreSQL reliability, API boundaries, and zero-downtime edge deployments.',
          },
          {
            name: 'Divya Krishnan',
            role: 'Embedded Firmware Lead',
            organization: 'Vega Devices',
            topic: 'Sensor Calibration & Hardware Telemetry',
            timeLabel: '02:00 PM – 02:45 PM IST',
            bio: 'Mentors student teams turning breadboard sensors into rugged competition-ready rigs.',
          },
        ],
      },
      is_visible: true,
      display_order: 11,
      status: 'draft',
    },
    {
      id: sectionUuid(12),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'artists',
      eyebrow: '11 · Cultural & Evening Set',
      heading: 'Showcase Closing Stage Artists',
      subheading: 'Custom performer lineup for this showcase blueprint',
      content: 'Demonstrates full Artist cards (banner, portrait, headliner highlight, time window, social links) in isolated Custom mode.',
      layout_config: { columns: 2 },
      source_config: { mode: 'custom', sourceType: 'artists', filterByEvent: true },
      section_data: {
        artists: [
          {
            id: 'showcase-artist-1',
            name: 'Kiran Varma Collective',
            stageName: 'Kiran Varma Live',
            genreOrRole: 'Electronic Indie Set',
            isHeadliner: true,
            dateLabel: '24 January 2027',
            timeLabel: '05:00 PM – 05:30 PM (IST)',
            venue: 'Main Courtyard Stage',
            photoAlt: 'Kiran Varma Live portrait graphic',
            bannerAlt: 'Kiran Varma Live stage banner graphic',
            bio: 'Closing synth and acoustic showcase welcoming builders as final jury scores are tallied.',
            socialLinks: {
              website: 'https://example.com/datara-showcase/artists/kiran-varma',
              youtube: 'https://example.com/datara-showcase/artists/kiran-varma-set',
            },
          },
          {
            id: 'showcase-artist-2',
            name: 'Meera & The Acoustics',
            stageName: 'Meera Unplugged',
            genreOrRole: 'Opening Showcase Act',
            isHeadliner: false,
            dateLabel: '24 January 2027',
            timeLabel: '04:30 PM – 05:00 PM (IST)',
            venue: 'Main Courtyard Stage',
            photoAlt: 'Meera Unplugged portrait graphic',
            bannerAlt: 'Meera Unplugged stage banner graphic',
            bio: 'Unplugged instrumental medley setting the atmosphere before final recognitions.',
            socialLinks: {
              instagram: 'https://example.com/datara-showcase/artists/meera-unplugged',
            },
          },
        ],
      },
      is_visible: true,
      display_order: 12,
      status: 'draft',
    },
    {
      id: sectionUuid(13),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'awards',
      eyebrow: '12 · Showcase Categories',
      heading: 'Showcase Citation Categories',
      subheading: 'Custom award categories isolated from DISHA public awards',
      content: '',
      layout_config: { columns: 2 },
      source_config: { mode: 'custom', sourceType: 'award_categories' },
      section_data: {
        categories: [
          {
            id: 'showcase-cat-1',
            name: 'Systems Craft Citation',
            badgeAlt: 'Systems Craft Citation emblem',
            description: 'Recognizes student builds demonstrating clean architecture, observability, and dependable offline handling.',
            awardees: [
              { id: 'sc-aw-1', name: 'Nikhil Thomas', designationOrRole: 'Final Year CSE', organization: 'Team CircuitCraft' },
            ],
          },
          {
            id: 'showcase-cat-2',
            name: 'Civic Impact Spotlight',
            badgeAlt: 'Civic Impact Spotlight emblem',
            description: 'Honours prototypes solving tangible campus accessibility or local community sustainability workflows.',
            awardees: [
              { id: 'sc-aw-2', name: 'Fathima Nizar', designationOrRole: 'Third Year ECE', organization: 'Team GreenGrid' },
            ],
          },
        ],
      },
      is_visible: true,
      display_order: 13,
      status: 'draft',
    },
    {
      id: sectionUuid(14),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'awardees',
      eyebrow: '13 · Featured Honourees',
      heading: 'Showcase Honourees Directory',
      subheading: '3:4 portrait display preserving full image proportions',
      content: '',
      layout_config: { columns: 2 },
      source_config: { mode: 'custom', sourceType: 'awardees' },
      section_data: {
        awardees: [
          {
            id: 'showcase-awardee-1',
            name: 'Nikhil Thomas',
            categoryName: 'Systems Craft Citation',
            designationOrRole: 'Systems Builder',
            organization: 'Christ College Showcase Cohort',
            photoAlt: 'Nikhil Thomas portrait placeholder',
            achievementSummary: 'Demonstrated a resilient local-first campus queue display with zero external runtime dependencies.',
          },
          {
            id: 'showcase-awardee-2',
            name: 'Fathima Nizar',
            categoryName: 'Civic Impact Spotlight',
            designationOrRole: 'Hardware Designer',
            organization: 'Christ College Showcase Cohort',
            photoAlt: 'Fathima Nizar portrait placeholder',
            achievementSummary: 'Built an energy-audit sensor kit visualizing classroom power usage in real time.',
          },
        ],
      },
      is_visible: true,
      display_order: 14,
      status: 'draft',
    },
    {
      id: sectionUuid(15),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'rules_eligibility',
      eyebrow: '14 · Guidelines',
      heading: 'Rules & Eligibility',
      subheading: 'Essential compliance checks for every showcase participant',
      content: 'Teams must check in before 09:30 AM IST and present original work created or integrated cleanly during the event window.',
      layout_config: {},
      source_config: {},
      section_data: {
        eligibility: 'Undergraduate & Postgraduate Students with valid college ID',
        teamSize: '1 to 3 members per team',
        rules: [
          'Every participant must carry a valid institution photo identity card at check-in.',
          'Bring personal laptops, chargers, and any specialized hardware adapters needed for your bay.',
          'Open-source libraries and frameworks are permitted when properly attributed during jury review.',
          'All showcase demos must run live on stage within the allotted 4-minute pitch window.',
          'Adhere to campus safety and lab equipment guidelines throughout the day.',
        ],
      },
      is_visible: true,
      display_order: 15,
      status: 'draft',
    },
    {
      id: sectionUuid(16),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'prizes',
      eyebrow: '15 · Rewards',
      heading: 'Prizes & Showcase Recognition',
      subheading: 'Merit grants, studio kits, and certificates across showcase tracks',
      content: 'Winners are announced at 05:00 PM IST following the concluding jury session.',
      layout_config: { columns: 3 },
      source_config: {},
      section_data: {
        prizes: [
          { rank: 'First Place', reward: 'Rs. 20,000 + Showcase Trophy', note: 'Plus fast-track demo slot at DATARA Main Day' },
          { rank: 'Second Place', reward: 'Rs. 12,000 + Merit Medal', note: 'Sponsored hardware voucher included' },
          { rank: 'Jury Special', reward: 'Rs. 8,000 + Craft Certificate', note: 'Best UX & Accessibility execution' },
        ],
      },
      is_visible: true,
      display_order: 16,
      status: 'draft',
    },
    {
      id: faqSectionId,
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'faqs',
      eyebrow: '16 · Frequently Asked Questions',
      heading: 'Participant FAQs',
      subheading: 'Click any item below to inspect the collapsible answer pattern',
      content: '',
      layout_config: {},
      source_config: {},
      section_data: {
        items: [
          {
            question: 'Can solo builders register for the Innovation Lab Sprint?',
            answer: 'Yes. Both solo participants and teams of up to 3 builders are eligible across all showcase tracks.',
          },
          {
            question: 'Will campus Wi-Fi and power extensions be available in the labs?',
            answer: 'Every studio bay has dedicated AC power sockets and temporary showcase Wi-Fi vouchers handed out at Registration Desk A.',
          },
          {
            question: 'Do attendees receive participation certificates?',
            answer: 'All checked-in participants who complete the afternoon project checkpoint receive verified DATARA ’27 participation certificates.',
          },
          {
            question: 'Where should teams upload pitch slides before 03:30 PM?',
            answer: 'Presentation links are collected via the submission portal listed in the External Links section below.',
          },
        ],
      },
      is_visible: true,
      display_order: 17,
      status: 'draft',
    },
    {
      id: sectionUuid(18),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'gallery',
      eyebrow: '17 · Visual Highlights',
      heading: 'Showcase Photo Gallery',
      subheading: 'Click any card to verify the full-screen Lightbox viewer',
      content: 'All images below are included in this showcase and are available for preview through the authorized Event Builder.',
      layout_config: { columns: 3 },
      source_config: { mode: 'custom', sourceType: 'gallery', filterByEvent: true },
      section_data: {
        images: [
          {
            id: 'sg-1',
            title: 'Atrium Check-In Setup',
            caption: 'Morning registration bay ready for badge verification',
            alt: 'Showcase Atrium Check-In mockup',
          },
          {
            id: 'sg-2',
            title: 'Studio Collaboration Tables',
            caption: 'Teams prototyping inside Innovation Sandbox Hall B',
            alt: 'Showcase Studio Tables mockup',
          },
          {
            id: 'sg-3',
            title: 'Main Stage Projection Demo',
            caption: 'Finalists presenting live builds during evening showcase',
            alt: 'Showcase Main Stage mockup',
          },
        ],
      },
      is_visible: true,
      display_order: 18,
      status: 'draft',
    },
    {
      id: sectionUuid(19),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'video',
      eyebrow: '18 · Featured Video',
      heading: 'Showcase Motion Teaser',
      subheading: 'Valid self-contained MP4 stream loaded from private staging',
      content: 'Demonstrates HTML5 <video controls> rendering for uploaded MP4 assets inside the builder.',
      media_bucket: STAGING_BUCKET,
      media_path: assets.videoPath,
      media_alt: 'DATARA Showcase MP4 test clip',
      layout_config: {},
      source_config: {},
      section_data: {
        externalVideoUrl: 'https://example.com/datara-showcase/teaser-video',
        caption: 'DATARA General Event Showcase teaser stream (test fixture MP4).',
      },
      is_visible: true,
      display_order: 19,
      status: 'draft',
    },
    {
      id: sectionUuid(20),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'image_carousel',
      eyebrow: '19 · Interactive Carousel',
      heading: 'Campus Zone Walkthrough Slides',
      subheading: 'Multi-slide previous/next controls and dot pagination',
      content: '',
      media_bucket: STAGING_BUCKET,
      media_path: assets.carouselFallbackPath,
      media_alt: 'Primary carousel fallback image',
      layout_config: {},
      source_config: { mode: 'custom', sourceType: 'gallery', filterByEvent: false },
      section_data: {
        slides: [
          {
            id: 'sc-slide-1',
            caption: 'Slide 1 — Main Academic Block Arrival & Orientation Desk',
            alt: 'Slide 1 arrival plaza visual',
          },
          {
            id: 'sc-slide-2',
            caption: 'Slide 2 — Maker Pods & Rapid Hardware Testing Benches',
            alt: 'Slide 2 maker pods visual',
          },
          {
            id: 'sc-slide-3',
            caption: 'Slide 3 — Evening Auditorium Finals & Merit Citations',
            alt: 'Slide 3 auditorium finals visual',
          },
        ],
      },
      is_visible: true,
      display_order: 20,
      status: 'draft',
    },
    {
      id: sectionUuid(21),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'partner_grid',
      eyebrow: '20 · Showcase Supporters',
      heading: 'Partners & Sponsors',
      subheading: 'Custom partner logo cards with tier badges and outbound links',
      content: '',
      layout_config: { columns: 3 },
      source_config: { mode: 'custom', sourceType: 'partners' },
      section_data: {
        partners: [
          {
            id: 'sp-1',
            name: 'Northstar Compute Labs',
            category: 'Title Track Supporter',
            websiteUrl: 'https://example.com/datara-showcase/partners/northstar',
          },
          {
            id: 'sp-2',
            name: 'Kochi Maker Guild',
            category: 'Hardware Clinic Partner',
            websiteUrl: 'https://example.com/datara-showcase/partners/maker-guild',
          },
          {
            id: 'sp-3',
            name: 'Vertex Campus Cloud',
            category: 'Infrastructure Patron',
            websiteUrl: 'https://example.com/datara-showcase/partners/vertex-cloud',
          },
        ],
      },
      is_visible: true,
      display_order: 21,
      status: 'draft',
    },
    {
      id: regSectionId,
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'registration',
      eyebrow: '21 · Registration & Entry',
      heading: 'Reserve Your Showcase Pass',
      subheading: 'Individual pass or up to 3 team members per track',
      content: 'Seats are allocated in order of confirmed registration before the closing deadline.',
      layout_config: {},
      source_config: {},
      section_data: {
        buttonLabel: 'Register for Showcase',
        registrationUrl: 'https://example.com/datara-showcase/register',
        deadlineLabel: '20 January 2027, 06:00 PM IST',
        statusLabel: 'Draft Test Registration Open',
        instructions:
          'Complete the official registration form with your team details and preferred morning clinic slot. Confirmation QR codes are emailed 48 hours prior.',
      },
      is_visible: true,
      display_order: 22,
      status: 'draft',
    },
    {
      id: sectionUuid(23),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'external_links',
      eyebrow: '22 · Resources',
      heading: 'External Links & Reference Portals',
      subheading: 'Curated external portals and submission endpoints',
      content: '',
      layout_config: { columns: 2 },
      source_config: {},
      section_data: {
        links: [
          {
            label: 'Track Starter Templates & Repo',
            url: 'https://example.com/datara-showcase/starter-templates',
            description: 'Reference starter kits and linting guidelines for Sprint participants.',
          },
          {
            label: 'Stage Pitch Deck Submission Form',
            url: 'https://example.com/datara-showcase/deck-upload',
            description: 'Upload final 4-minute demo slides before 03:30 PM IST on 24 January.',
          },
          {
            label: 'Campus Navigation & Parking Map',
            url: 'https://example.com/datara-showcase/campus-map',
            description: 'Directions to Christ College of Engineering gates and Main Block Hall.',
          },
        ],
      },
      is_visible: true,
      display_order: 23,
      status: 'draft',
    },
    {
      id: sectionUuid(24),
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'downloads',
      eyebrow: '23 · Documents',
      heading: 'DATARA Showcase Official Handbook (PDF)',
      subheading: 'Staged PDF document plus reference download links',
      content: 'Attached PDF opens directly from local staging during authorized Draft Preview.',
      media_bucket: STAGING_BUCKET,
      media_path: assets.pdfPath,
      media_alt: 'DATARA Showcase Official Handbook PDF',
      layout_config: {},
      source_config: {},
      section_data: {
        downloads: [
          {
            label: 'Hardware Safety & Lab Equipment Sheet',
            url: 'https://example.com/datara-showcase/downloads/hardware-safety.pdf',
            description: 'Voltage limits and soldering station checkout rules (external URL example).',
          },
          {
            label: 'Team Jury Evaluation Score Card',
            url: 'https://example.com/datara-showcase/downloads/jury-rubric.pdf',
            description: 'Breakdown of Innovation, Execution, Accessibility, and Stage Demo points.',
          },
        ],
      },
      is_visible: true,
      display_order: 24,
      status: 'draft',
    },
    {
      id: instrSectionId,
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'important_instructions',
      eyebrow: '24 · Important Instructions',
      heading: 'Check-In & Coordinator Guidance',
      subheading: 'Mandatory reporting instructions for showcase day',
      content: 'Please arrive early enough to clear equipment checks before opening remarks.',
      layout_config: {},
      source_config: {},
      section_data: {
        instructions: [
          'Report at Main Atrium Desk A at least 30 minutes prior to the 09:30 AM IST opening briefing.',
          'Carry your institutional ID card and signed lab safety acknowledgement.',
          'Keep presentation assets available offline on a USB drive or local laptop build as backup.',
          'Notify a bay volunteer immediately before moving any shared bench power supply.',
          'Remain inside the CCE Auditorium during closing demos to collect merit certificates.',
        ],
        coordinatorName: 'Arjun Dev (Showcase Desk Lead)',
        coordinatorEmail: 'datara-showcase-coord@example.com',
      },
      is_visible: true,
      display_order: 25,
      status: 'draft',
    },

    // =========================================================================
    // Four Card Collection Sections Demonstrating Every Layout & Every Action
    // =========================================================================
    {
      id: posterCollectionId,
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'card_collection',
      eyebrow: '25 · Card Layout 1 — Poster Grid',
      heading: 'Flagship Tracks & Clinics (Poster Layout)',
      subheading: 'Demonstrates 3-column Poster cards + Individual Detail Page, External URL, and No-Action variants',
      content: 'Click "Explore Sprint Details" on the first card below to inspect a complete 10-section Card Detail Page.',
      layout_config: {
        cardLayout: 'poster',
        columns: 3,
        imageRatio: '16/9',
        imagePlacement: 'top',
        equalHeight: true,
        cardAlignment: 'center',
        defaultSort: 'manual',
        showBadge: true,
        showAction: true,
      },
      source_config: { mode: 'custom', sourceType: 'technical_pre_events', filterByEvent: true },
      section_data: { emptyMessage: 'Poster cards pending.' },
      is_visible: true,
      display_order: 26,
      status: 'draft',
    },
    {
      id: horizontalCollectionId,
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'card_collection',
      eyebrow: '26 · Card Layout 2 — Horizontal Split',
      heading: 'Hands-On Sessions & Arenas (Horizontal Layout)',
      subheading: 'Demonstrates 2-column Horizontal left-media cards + Registration URL, Section Jump, and No-Action variants',
      content: '',
      layout_config: {
        cardLayout: 'horizontal',
        columns: 2,
        imageRatio: '16/9',
        imagePlacement: 'left',
        equalHeight: true,
        cardAlignment: 'center',
        defaultSort: 'manual',
        showBadge: true,
        showAction: true,
      },
      source_config: { mode: 'custom', sourceType: 'technical_pre_events', filterByEvent: true },
      section_data: { emptyMessage: 'Horizontal cards pending.' },
      is_visible: true,
      display_order: 27,
      status: 'draft',
    },
    {
      id: featuredCollectionId,
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'card_collection',
      eyebrow: '27 · Card Layout 3 — Featured Hero Overlay',
      heading: 'Spotlight Keynotes (Featured Background Layout)',
      subheading: 'Demonstrates Featured cards with image behind overlay + External Link and Registration Jump actions',
      content: '',
      layout_config: {
        cardLayout: 'featured',
        columns: 2,
        imageRatio: '16/9',
        imagePlacement: 'background',
        equalHeight: true,
        cardAlignment: 'center',
        defaultSort: 'manual',
        showBadge: true,
        showAction: true,
      },
      source_config: { mode: 'custom', sourceType: 'technical_pre_events', filterByEvent: true },
      section_data: { emptyMessage: 'Featured cards pending.' },
      is_visible: true,
      display_order: 28,
      status: 'draft',
    },
    {
      id: compactCollectionId,
      page_id: SHOWCASE_PAGE_ID,
      section_type: 'card_collection',
      eyebrow: '28 · Card Layout 4 — Compact Directory',
      heading: 'Support Desks & Quick Access (Compact Layout)',
      subheading: 'Demonstrates 4-column image-free Compact cards across all link/action behaviors',
      content: '',
      layout_config: {
        cardLayout: 'compact',
        columns: 4,
        imageRatio: '16/9',
        imagePlacement: 'top',
        equalHeight: true,
        cardAlignment: 'center',
        defaultSort: 'manual',
        showBadge: true,
        showAction: true,
      },
      source_config: { mode: 'custom', sourceType: 'technical_pre_events', filterByEvent: true },
      section_data: { emptyMessage: 'Compact cards pending.' },
      is_visible: true,
      display_order: 29,
      status: 'draft',
    },
  ];

  // 12 Cards covering all 4 layouts & all 5 actions
  const items = [
    // Poster Grid (3 cards)
    {
      id: itemUuid(1),
      page_id: SHOWCASE_PAGE_ID,
      section_id: posterCollectionId,
      card_type: 'competition',
      title: 'Innovation Lab Sprint',
      slug: 'innovation-lab-sprint',
      subtitle: 'Flagship Rapid Architecture Challenge',
      short_description:
        'A 6-hour team engineering sprint focused on offline-resilient campus tools. Opens a complete 10-section Card Detail Page.',
      full_description:
        'Teams design, test, and pitch a production-minded prototype in 6 hours with dedicated mentor checkpoints and live jury reviews.',
      badge: 'Detail Page Demo',
      icon: 'sparkles',
      item_date: '2027-01-24',
      start_time: '10:00:00',
      end_time: '16:00:00',
      timezone: 'Asia/Kolkata',
      venue: 'Innovation Sandbox Hall B',
      metadata: { Track: 'Full Stack', Team: '2–3 Builders', Pool: 'Rs. 20,000' },
      image_bucket: STAGING_BUCKET,
      image_path: assets.cardImagePaths[1],
      image_alt: 'Innovation Lab Sprint card cover',
      action_type: 'detail_page',
      action_label: 'Explore Sprint Details',
      detail_page_enabled: true,
      detail_settings: { showBreadcrumbs: true },
      is_visible: true,
      display_order: 1,
      status: 'draft',
    },
    {
      id: itemUuid(2),
      page_id: SHOWCASE_PAGE_ID,
      section_id: posterCollectionId,
      card_type: 'workshop',
      title: 'Open Hardware Clinic',
      slug: 'open-hardware-clinic',
      subtitle: 'Bench Debugging & Telemetry Session',
      short_description:
        'Guided bench session covering oscilloscope diagnostics, I2C bus debugging, and safe Li-Ion enclosure design.',
      badge: 'External Link',
      icon: 'cpu',
      item_date: '2027-01-24',
      start_time: '11:00:00',
      end_time: '13:00:00',
      timezone: 'Asia/Kolkata',
      venue: 'Electronics Lab 2',
      metadata: { Track: 'Hardware', Format: 'Bench Lab' },
      image_bucket: STAGING_BUCKET,
      image_path: assets.cardImagePaths[2],
      image_alt: 'Open Hardware Clinic cover',
      action_type: 'external_url',
      action_label: 'Open Lab Syllabus',
      action_url: 'https://example.com/datara-showcase/hardware-clinic',
      detail_page_enabled: false,
      detail_settings: {},
      is_visible: true,
      display_order: 2,
      status: 'draft',
    },
    {
      id: itemUuid(3),
      page_id: SHOWCASE_PAGE_ID,
      section_id: posterCollectionId,
      card_type: 'activity',
      title: 'Lightning Talks Stage',
      slug: 'lightning-talks-stage',
      subtitle: '5-Minute Student Show & Tell',
      short_description:
        'Walk-up microphone stage where attendees share side projects, compilers, robots, and creative code experiments.',
      badge: 'Display Only',
      icon: 'mic',
      item_date: '2027-01-24',
      start_time: '14:00:00',
      end_time: '15:15:00',
      timezone: 'Asia/Kolkata',
      venue: 'Quadrangle Mini Stage',
      metadata: { Entry: 'Walk-In', Slots: '12 Speakers' },
      image_bucket: STAGING_BUCKET,
      image_path: assets.cardImagePaths[3],
      image_alt: 'Lightning Talks Stage cover',
      action_type: 'none',
      detail_page_enabled: false,
      detail_settings: {},
      is_visible: true,
      display_order: 3,
      status: 'draft',
    },

    // Horizontal Cards (3 cards)
    {
      id: itemUuid(4),
      page_id: SHOWCASE_PAGE_ID,
      section_id: horizontalCollectionId,
      card_type: 'workshop',
      title: 'UI Architecture Workshop',
      slug: 'ui-architecture-workshop',
      subtitle: 'Component Systems & Contrast Audit Lab',
      short_description:
        'Hands-on frontend session examining WCAG contrast, keyboard traps, and responsive card geometry under real copy.',
      badge: 'Registration CTA',
      item_date: '2027-01-24',
      start_time: '10:30:00',
      end_time: '12:30:00',
      timezone: 'Asia/Kolkata',
      venue: 'Design Studio 104',
      metadata: { Level: 'Intermediate', Seats: '40 Max' },
      image_bucket: STAGING_BUCKET,
      image_path: assets.cardImagePaths[4],
      image_alt: 'UI Architecture Workshop cover',
      action_type: 'registration_url',
      action_label: 'Register Seat',
      action_url: 'https://example.com/datara-showcase/register/ui-workshop',
      detail_page_enabled: false,
      detail_settings: {},
      is_visible: true,
      display_order: 1,
      status: 'draft',
    },
    {
      id: itemUuid(5),
      page_id: SHOWCASE_PAGE_ID,
      section_id: horizontalCollectionId,
      card_type: 'standard',
      title: 'Campus Arena Orientation',
      slug: 'campus-arena-orientation',
      subtitle: 'Navigation, Wi-Fi & FAQ Walkthrough',
      short_description:
        'Quick overview covering check-in counters, power bays, and common participant questions answered cleanly on this page.',
      badge: 'Section Jump',
      item_date: '2027-01-24',
      start_time: '09:30:00',
      end_time: '10:00:00',
      timezone: 'Asia/Kolkata',
      venue: 'Main Atrium',
      metadata: { Target: 'FAQs Section' },
      image_bucket: STAGING_BUCKET,
      image_path: assets.cardImagePaths[5],
      image_alt: 'Campus Arena Orientation cover',
      action_type: 'section_link',
      action_label: 'Jump to FAQs',
      action_target_section_id: faqSectionId,
      detail_page_enabled: false,
      detail_settings: {},
      is_visible: true,
      display_order: 2,
      status: 'draft',
    },
    {
      id: itemUuid(6),
      page_id: SHOWCASE_PAGE_ID,
      section_id: horizontalCollectionId,
      card_type: 'activity',
      title: 'Prototype Demo Pods',
      slug: 'prototype-demo-pods',
      subtitle: 'Open Exhibition Corridor',
      short_description:
        'Walk-through exhibition corridor showcasing hardware rigs, interactive dashboards, and campus robotics builds all afternoon.',
      badge: 'Walk-In Display',
      item_date: '2027-01-24',
      start_time: '13:30:00',
      end_time: '16:30:00',
      timezone: 'Asia/Kolkata',
      venue: 'Academic Corridor B',
      metadata: { Access: 'All Pass Holders' },
      image_bucket: STAGING_BUCKET,
      image_path: assets.cardImagePaths[6],
      image_alt: 'Prototype Demo Pods cover',
      action_type: 'none',
      detail_page_enabled: false,
      detail_settings: {},
      is_visible: true,
      display_order: 3,
      status: 'draft',
    },

    // Featured Hero-Background Cards (2 cards)
    {
      id: itemUuid(7),
      page_id: SHOWCASE_PAGE_ID,
      section_id: featuredCollectionId,
      card_type: 'speaker',
      title: 'Flagship Design Review Panel',
      slug: 'flagship-design-review-panel',
      subtitle: 'Live Architecture & UX Teardown',
      short_description:
        'Senior engineers and product designers critique live student projects on stage to highlight practical trade-offs.',
      badge: 'Featured Highlight',
      item_date: '2027-01-24',
      start_time: '15:00:00',
      end_time: '16:15:00',
      timezone: 'Asia/Kolkata',
      venue: 'CCE Main Auditorium',
      metadata: { Format: 'Audited Panel' },
      image_bucket: STAGING_BUCKET,
      image_path: assets.cardImagePaths[7],
      image_alt: 'Flagship Design Review Panel backdrop',
      action_type: 'external_url',
      action_label: 'View Panel Brief',
      action_url: 'https://example.com/datara-showcase/panel-brief',
      detail_page_enabled: false,
      detail_settings: {},
      is_visible: true,
      display_order: 1,
      status: 'draft',
    },
    {
      id: itemUuid(8),
      page_id: SHOWCASE_PAGE_ID,
      section_id: featuredCollectionId,
      card_type: 'performer',
      title: 'Closing Keynote & Evening Set',
      slug: 'closing-keynote-evening-set',
      subtitle: 'Merit Citations & Live Finale',
      short_description:
        'Celebrate winning builds and close out the Showcase Day together with music, reflections, and DATARA ’27 announcements.',
      badge: 'Jump to Register',
      item_date: '2027-01-24',
      start_time: '16:30:00',
      end_time: '17:30:00',
      timezone: 'Asia/Kolkata',
      venue: 'Main Courtyard Stage',
      metadata: { Finale: 'Open Entry' },
      image_bucket: STAGING_BUCKET,
      image_path: assets.cardImagePaths[8],
      image_alt: 'Closing Keynote & Evening Set backdrop',
      action_type: 'section_link',
      action_label: 'Go to Registration',
      action_target_section_id: regSectionId,
      detail_page_enabled: false,
      detail_settings: {},
      is_visible: true,
      display_order: 2,
      status: 'draft',
    },

    // Compact Grid (4 cards)
    {
      id: itemUuid(9),
      page_id: SHOWCASE_PAGE_ID,
      section_id: compactCollectionId,
      card_type: 'custom',
      title: 'Team Formation Desk',
      slug: 'team-formation-desk',
      subtitle: 'Solo Builder Matchmaking',
      short_description: 'Looking for a frontend, ML, or hardware teammate? Stop by at 09:15 AM IST.',
      badge: 'Check-In Zone',
      item_date: '2027-01-24',
      start_time: '09:15:00',
      end_time: '09:45:00',
      timezone: 'Asia/Kolkata',
      venue: 'Lobby Counter B',
      metadata: { Support: 'Volunteers' },
      action_type: 'section_link',
      action_label: 'Reporting Rules',
      action_target_section_id: instrSectionId,
      detail_page_enabled: false,
      detail_settings: {},
      is_visible: true,
      display_order: 1,
      status: 'draft',
    },
    {
      id: itemUuid(10),
      page_id: SHOWCASE_PAGE_ID,
      section_id: compactCollectionId,
      card_type: 'custom',
      title: 'Submission Guidelines Portal',
      slug: 'submission-guidelines-portal',
      subtitle: 'Demo Upload Specifications',
      short_description: 'Formatting checklist for Git repositories, README notes, and live URL links.',
      badge: 'Documentation',
      venue: 'Online Showcase Portal',
      metadata: { Format: 'Markdown + PDF' },
      action_type: 'external_url',
      action_label: 'Open Guidelines',
      action_url: 'https://example.com/datara-showcase/guidelines',
      detail_page_enabled: false,
      detail_settings: {},
      is_visible: true,
      display_order: 2,
      status: 'draft',
    },
    {
      id: itemUuid(11),
      page_id: SHOWCASE_PAGE_ID,
      section_id: compactCollectionId,
      card_type: 'custom',
      title: 'Participant Pass Desk',
      slug: 'participant-pass-desk',
      subtitle: 'Visitor & Builder Badges',
      short_description: 'Reserve a visitor showcase pass to attend afternoon demos and talks.',
      badge: 'Register Now',
      venue: 'Atrium Counter A',
      metadata: { Quota: '180 Passes' },
      action_type: 'registration_url',
      action_label: 'Get Showcase Pass',
      action_url: 'https://example.com/datara-showcase/register/pass',
      detail_page_enabled: false,
      detail_settings: {},
      is_visible: true,
      display_order: 3,
      status: 'draft',
    },
    {
      id: itemUuid(12),
      page_id: SHOWCASE_PAGE_ID,
      section_id: compactCollectionId,
      card_type: 'custom',
      title: 'Mentor Helpdesk Lounge',
      slug: 'mentor-helpdesk-lounge',
      subtitle: 'All-Day Architecture Q&A',
      short_description: 'Drop in for quick code debugging, pitch rehearsal, or hardware safety sign-off.',
      badge: 'Drop-In Lounge',
      venue: 'Sandbox Annex Room 102',
      metadata: { Hours: '10 AM – 4 PM' },
      action_type: 'none',
      detail_page_enabled: false,
      detail_settings: {},
      is_visible: true,
      display_order: 4,
      status: 'draft',
    },
  ];

  // 10 Independent Detail Sections inside Card 1 ("Innovation Lab Sprint")
  // Ordered intentionally (prizes & rules BEFORE schedule) to showcase independent detail ordering.
  const detailItemId = itemUuid(1);
  const detailSections = [
    {
      id: detailSectionUuid(1),
      item_id: detailItemId,
      section_type: 'hero',
      eyebrow: 'Showcase Track · Individual Detail Page',
      heading: 'Innovation Lab Sprint',
      subheading: '6-hour rapid prototyping challenge for student teams — Innovation Sandbox Hall B',
      content: 'Design, build, and demonstrate an offline-resilient campus or civic application in six focused hours.',
      media_bucket: STAGING_BUCKET,
      media_path: assets.detailHeroPath,
      media_alt: 'Innovation Lab Sprint detail hero visual',
      layout_config: { showBackLink: true, showStatusBadge: true },
      source_config: {},
      section_data: {
        primaryCtaLabel: 'Register Team',
        primaryCtaUrl: 'https://example.com/datara-showcase/sprint/register',
        secondaryCtaLabel: 'Starter Kit Guide',
        secondaryCtaUrl: 'https://example.com/datara-showcase/sprint/starter-kit',
      },
      is_visible: true,
      display_order: 1,
      status: 'draft',
    },
    {
      id: detailSectionUuid(2),
      item_id: detailItemId,
      section_type: 'rich_text',
      eyebrow: 'Track Overview',
      heading: 'Build Something Dependable in Six Hours',
      subheading: 'Prompt themes released live at 10:00 AM IST',
      content:
        'Innovation Lab Sprint evaluates clear problem framing, working interactive prototypes, and graceful failure handling over slide-deck hype.\n\nThis detail page demonstrates independent section composition inside a single card (`datara_event_item_sections`), allowing track leads to place Prizes and Rules right at the top before Schedule and FAQs.',
      layout_config: { alignment: 'left' },
      source_config: {},
      section_data: {},
      is_visible: true,
      display_order: 2,
      status: 'draft',
    },
    {
      id: detailSectionUuid(3),
      item_id: detailItemId,
      section_type: 'prizes',
      eyebrow: 'Track Awards',
      heading: 'Sprint Prize Pool & Recognition',
      subheading: 'Ordered before schedule to show independent detail page layout',
      content: '',
      layout_config: { columns: 3 },
      source_config: {},
      section_data: {
        prizes: [
          { rank: 'Sprint Winner', reward: 'Rs. 12,000 + Track Trophy', note: 'Guaranteed Showcase Finale Slot' },
          { rank: 'Runner-Up', reward: 'Rs. 5,000 + Certificate', note: 'Mentor Follow-Up Session' },
          { rank: 'Best Reliability', reward: 'Rs. 3,000 + Swag Kit', note: 'Cleanest test & error states' },
        ],
      },
      is_visible: true,
      display_order: 3,
      status: 'draft',
    },
    {
      id: detailSectionUuid(4),
      item_id: detailItemId,
      section_type: 'rules_eligibility',
      eyebrow: 'Sprint Rules',
      heading: 'Rules & Team Requirements',
      subheading: 'Clear guidelines for Innovation Lab Sprint builders',
      content: '',
      layout_config: {},
      source_config: {},
      section_data: {
        eligibility: 'Open to B.Tech / M.Tech / BCA / Design Students',
        teamSize: '2 to 3 members per team',
        rules: [
          'Core implementation must be written during the 6-hour sprint window.',
          'Public UI component libraries and open-source starter configs are allowed.',
          'Final checkpoint commit must be pushed before 03:45 PM IST.',
          'Live working demo on localhost or staging URL is required for final scoring.',
        ],
      },
      is_visible: true,
      display_order: 4,
      status: 'draft',
    },
    {
      id: detailSectionUuid(5),
      item_id: detailItemId,
      section_type: 'event_details',
      eyebrow: 'Sprint Logistics',
      heading: 'Date, Window & Sandbox Venue',
      subheading: 'Direct track logistics',
      content: '',
      layout_config: { showCalendarLinks: false, columns: 3 },
      source_config: { mode: 'custom' },
      section_data: {
        dateLabel: '24 January 2027',
        timeLabel: '10:00 AM – 04:00 PM',
        venue: 'Innovation Sandbox Hall B, CCE',
        eligibility: 'UG / PG Student Builders',
        teamSize: '2–3 Members',
        extraFacts: [
          { label: 'Mentors Available', value: '6 Engineers on Floor' },
        ],
      },
      is_visible: true,
      display_order: 5,
      status: 'draft',
    },
    {
      id: detailSectionUuid(6),
      item_id: detailItemId,
      section_type: 'schedule',
      eyebrow: 'Sprint Timeline',
      heading: '6-Hour Sprint Milestones',
      subheading: 'Track checkpoints in IST',
      content: '',
      layout_config: {},
      source_config: { mode: 'custom' },
      section_data: {
        entries: [
          {
            title: 'Track Prompt Release & Bay Setup',
            dateLabel: '24 January 2027',
            timeLabel: '10:00 AM – 10:20 AM',
            venue: 'Sandbox Hall B',
            description: 'Pick one of three problem tracks and register your team repo.',
          },
          {
            title: 'Mid-Sprint Mentor Review',
            dateLabel: '24 January 2027',
            timeLabel: '01:00 PM – 01:45 PM',
            venue: 'Sandbox Hall B',
            description: '5-minute architecture & UX check with visiting mentors.',
          },
          {
            title: 'Code Freeze & Track Demos',
            dateLabel: '24 January 2027',
            timeLabel: '03:45 PM – 04:30 PM',
            venue: 'Sandbox Hall B Projector Stage',
            description: 'Live 4-minute functional demo per team before final jury.',
          },
        ],
      },
      is_visible: true,
      display_order: 6,
      status: 'draft',
    },
    {
      id: detailSectionUuid(7),
      item_id: detailItemId,
      section_type: 'gallery',
      eyebrow: 'Track Visuals',
      heading: 'Sandbox Bay Previews',
      subheading: 'Staged detail-page gallery preview',
      content: '',
      layout_config: { columns: 2 },
      source_config: { mode: 'custom' },
      section_data: {
        images: [
          {
            id: 'dg-1',
            title: 'Sandbox Team Pods',
            caption: 'Dedicated worktables inside Hall B',
            alt: 'Sandbox team pods graphic',
          },
          {
            id: 'dg-2',
            title: 'Final Demo Setup',
            caption: 'Dual HDMI pitch station for team walkthroughs',
            alt: 'Final demo setup graphic',
          },
        ],
      },
      is_visible: true,
      display_order: 7,
      status: 'draft',
    },
    {
      id: detailSectionUuid(8),
      item_id: detailItemId,
      section_type: 'faqs',
      eyebrow: 'Track FAQs',
      heading: 'Sprint Questions',
      subheading: 'Track-specific answers',
      content: '',
      layout_config: {},
      source_config: {},
      section_data: {
        items: [
          {
            question: 'Is internet access guaranteed for package installs?',
            answer: 'Local npm/pip cache mirrors and guest Wi-Fi are provided, but teams are encouraged to pre-cache starter dependencies.',
          },
          {
            question: 'Can we switch tracks after the 10:00 AM briefing?',
            answer: 'Yes, teams may finalize their chosen prompt anytime before the 11:30 AM checkpoint.',
          },
        ],
      },
      is_visible: true,
      display_order: 8,
      status: 'draft',
    },
    {
      id: detailSectionUuid(9),
      item_id: detailItemId,
      section_type: 'important_instructions',
      eyebrow: 'Track Guidelines',
      heading: 'Sprint Check-In Notes',
      subheading: 'Bring your own hardware & cables',
      content: '',
      layout_config: {},
      source_config: {},
      section_data: {
        instructions: [
          'Seat check-in closes at 10:15 AM IST inside Sandbox Hall B.',
          'Ensure at least one laptop per team supports HDMI output for live judging.',
        ],
        coordinatorName: 'Sneha Varghese (Track Lead)',
        coordinatorEmail: 'datara-sprint-lead@example.com',
      },
      is_visible: true,
      display_order: 9,
      status: 'draft',
    },
    {
      id: detailSectionUuid(10),
      item_id: detailItemId,
      section_type: 'registration',
      eyebrow: 'Enter Track',
      heading: 'Join Innovation Lab Sprint',
      subheading: 'Limited to 20 teams',
      content: 'Reserve your Sprint bay early — teams confirm participation with a college ID on arrival.',
      layout_config: {},
      source_config: {},
      section_data: {
        buttonLabel: 'Register Team for Sprint',
        registrationUrl: 'https://example.com/datara-showcase/sprint/register',
        deadlineLabel: '20 January 2027, 06:00 PM IST',
        statusLabel: 'Sprint Seats Open (Test Only)',
        instructions: 'One registration submission per 2–3 member team.',
      },
      is_visible: true,
      display_order: 10,
      status: 'draft',
    },
  ];

  const customMediaRows = [
    {
      id: assets.customArtists.a1Portrait.id,
      page_id: SHOWCASE_PAGE_ID,
      parent_scope: 'event_section',
      section_id: sectionUuid(12),
      item_section_id: null,
      section_type: 'artists',
      item_key: 'showcase-artist-1',
      slot: 'photo',
      media_bucket: assets.customArtists.a1Portrait.bucket,
      media_path: assets.customArtists.a1Portrait.path,
      media_external_url: null,
      alt_text: 'Kiran Varma Live portrait graphic',
      mime_type: assets.customArtists.a1Portrait.mimeType,
      file_size_bytes: assets.customArtists.a1Portrait.fileSizeBytes,
      status: 'draft',
    },
    {
      id: assets.customArtists.a1Banner.id,
      page_id: SHOWCASE_PAGE_ID,
      parent_scope: 'event_section',
      section_id: sectionUuid(12),
      item_section_id: null,
      section_type: 'artists',
      item_key: 'showcase-artist-1',
      slot: 'banner',
      media_bucket: assets.customArtists.a1Banner.bucket,
      media_path: assets.customArtists.a1Banner.path,
      media_external_url: null,
      alt_text: 'Kiran Varma Live stage banner graphic',
      mime_type: assets.customArtists.a1Banner.mimeType,
      file_size_bytes: assets.customArtists.a1Banner.fileSizeBytes,
      status: 'draft',
    },
    {
      id: assets.customArtists.a2Portrait.id,
      page_id: SHOWCASE_PAGE_ID,
      parent_scope: 'event_section',
      section_id: sectionUuid(12),
      item_section_id: null,
      section_type: 'artists',
      item_key: 'showcase-artist-2',
      slot: 'photo',
      media_bucket: assets.customArtists.a2Portrait.bucket,
      media_path: assets.customArtists.a2Portrait.path,
      media_external_url: null,
      alt_text: 'Meera Unplugged portrait graphic',
      mime_type: assets.customArtists.a2Portrait.mimeType,
      file_size_bytes: assets.customArtists.a2Portrait.fileSizeBytes,
      status: 'draft',
    },
    {
      id: assets.customArtists.a2Banner.id,
      page_id: SHOWCASE_PAGE_ID,
      parent_scope: 'event_section',
      section_id: sectionUuid(12),
      item_section_id: null,
      section_type: 'artists',
      item_key: 'showcase-artist-2',
      slot: 'banner',
      media_bucket: assets.customArtists.a2Banner.bucket,
      media_path: assets.customArtists.a2Banner.path,
      media_external_url: null,
      alt_text: 'Meera Unplugged stage banner graphic',
      mime_type: assets.customArtists.a2Banner.mimeType,
      file_size_bytes: assets.customArtists.a2Banner.fileSizeBytes,
      status: 'draft',
    },
    {
      id: assets.customAwards[0].id,
      page_id: SHOWCASE_PAGE_ID,
      parent_scope: 'event_section',
      section_id: sectionUuid(13),
      item_section_id: null,
      section_type: 'awards',
      item_key: 'showcase-cat-1',
      slot: 'badge',
      media_bucket: assets.customAwards[0].bucket,
      media_path: assets.customAwards[0].path,
      media_external_url: null,
      alt_text: 'Systems Craft Citation emblem',
      mime_type: assets.customAwards[0].mimeType,
      file_size_bytes: assets.customAwards[0].fileSizeBytes,
      status: 'draft',
    },
    {
      id: assets.customAwards[1].id,
      page_id: SHOWCASE_PAGE_ID,
      parent_scope: 'event_section',
      section_id: sectionUuid(13),
      item_section_id: null,
      section_type: 'awards',
      item_key: 'showcase-cat-2',
      slot: 'badge',
      media_bucket: assets.customAwards[1].bucket,
      media_path: assets.customAwards[1].path,
      media_external_url: null,
      alt_text: 'Civic Impact Spotlight emblem',
      mime_type: assets.customAwards[1].mimeType,
      file_size_bytes: assets.customAwards[1].fileSizeBytes,
      status: 'draft',
    },
    {
      id: assets.customAwardees[0].id,
      page_id: SHOWCASE_PAGE_ID,
      parent_scope: 'event_section',
      section_id: sectionUuid(14),
      item_section_id: null,
      section_type: 'awardees',
      item_key: 'showcase-awardee-1',
      slot: 'photo',
      media_bucket: assets.customAwardees[0].bucket,
      media_path: assets.customAwardees[0].path,
      media_external_url: null,
      alt_text: 'Nikhil Thomas portrait placeholder',
      mime_type: assets.customAwardees[0].mimeType,
      file_size_bytes: assets.customAwardees[0].fileSizeBytes,
      status: 'draft',
    },
    {
      id: assets.customAwardees[1].id,
      page_id: SHOWCASE_PAGE_ID,
      parent_scope: 'event_section',
      section_id: sectionUuid(14),
      item_section_id: null,
      section_type: 'awardees',
      item_key: 'showcase-awardee-2',
      slot: 'photo',
      media_bucket: assets.customAwardees[1].bucket,
      media_path: assets.customAwardees[1].path,
      media_external_url: null,
      alt_text: 'Fathima Nizar portrait placeholder',
      mime_type: assets.customAwardees[1].mimeType,
      file_size_bytes: assets.customAwardees[1].fileSizeBytes,
      status: 'draft',
    },
    ...assets.customGallery.map((asset, idx) => ({
      id: asset.id,
      page_id: SHOWCASE_PAGE_ID,
      parent_scope: 'event_section',
      section_id: sectionUuid(18),
      item_section_id: null,
      section_type: 'gallery',
      item_key: `sg-${idx + 1}`,
      slot: 'image',
      media_bucket: asset.bucket,
      media_path: asset.path,
      media_external_url: null,
      alt_text: ['Showcase Atrium Check-In mockup', 'Showcase Studio Tables mockup', 'Showcase Main Stage mockup'][idx],
      mime_type: asset.mimeType,
      file_size_bytes: asset.fileSizeBytes,
      status: 'draft',
    })),
    ...assets.customCarousel.map((asset, idx) => ({
      id: asset.id,
      page_id: SHOWCASE_PAGE_ID,
      parent_scope: 'event_section',
      section_id: sectionUuid(20),
      item_section_id: null,
      section_type: 'image_carousel',
      item_key: `sc-slide-${idx + 1}`,
      slot: 'slide',
      media_bucket: asset.bucket,
      media_path: asset.path,
      media_external_url: null,
      alt_text: ['Slide 1 arrival plaza visual', 'Slide 2 maker pods visual', 'Slide 3 auditorium finals visual'][idx],
      mime_type: asset.mimeType,
      file_size_bytes: asset.fileSizeBytes,
      status: 'draft',
    })),
    ...assets.customPartners.map((asset, idx) => ({
      id: asset.id,
      page_id: SHOWCASE_PAGE_ID,
      parent_scope: 'event_section',
      section_id: sectionUuid(21),
      item_section_id: null,
      section_type: 'partner_grid',
      item_key: `sp-${idx + 1}`,
      slot: 'logo',
      media_bucket: asset.bucket,
      media_path: asset.path,
      media_external_url: null,
      alt_text: `${['Northstar Compute Labs', 'Kochi Maker Guild', 'Vertex Campus Cloud'][idx]} logo`,
      mime_type: asset.mimeType,
      file_size_bytes: asset.fileSizeBytes,
      status: 'draft',
    })),
    ...assets.customDetailGallery.map((asset, idx) => ({
      id: asset.id,
      page_id: SHOWCASE_PAGE_ID,
      parent_scope: 'event_item_section',
      section_id: null,
      item_section_id: detailSectionUuid(7),
      section_type: 'gallery',
      item_key: `dg-${idx + 1}`,
      slot: 'image',
      media_bucket: asset.bucket,
      media_path: asset.path,
      media_external_url: null,
      alt_text: ['Sandbox team pods graphic', 'Final demo setup graphic'][idx],
      mime_type: asset.mimeType,
      file_size_bytes: asset.fileSizeBytes,
      status: 'draft',
    })),
  ];

  const eventRow = {
    id: SHOWCASE_EVENT_ID,
    slug: SHOWCASE_SLUG,
    title: activeTarget.title,
    subtitle: 'Complete Event Builder Showcase Blueprint (Test Only — Unpublished)',
    category: 'general',
    short_description:
      'Interactive test showcase covering all 26 Event Builder section types, 4 card collection layouts, all 5 card actions, and an individual card detail page.',
    description:
      'This draft-only showcase event lets administrators inspect and verify every DATARA Event Builder capability inside Admin Draft Preview without exposing test content on public pages.',
    poster_bucket: STAGING_BUCKET,
    poster_path: assets.eventPosterPath,
    poster_external_url: null,
    poster_alt: 'DATARA General Event Showcase poster graphic',
    landscape_banner_bucket: STAGING_BUCKET,
    landscape_banner_path: assets.heroLandscape,
    landscape_banner_external_url: null,
    landscape_banner_alt: 'DATARA General Event Showcase landscape banner',
    portrait_banner_bucket: STAGING_BUCKET,
    portrait_banner_path: assets.heroPortrait,
    portrait_banner_external_url: null,
    portrait_banner_alt: 'DATARA General Event Showcase portrait banner',
    start_at: '2027-01-24T09:30:00+05:30',
    end_at: '2027-01-24T17:30:00+05:30',
    date_label: '24 January 2027',
    timezone: 'Asia/Kolkata',
    venue: 'Christ College of Engineering, Irinjalakuda',
    eligibility: 'Engineering & Design Students (Showcase Test Fixture)',
    registration_url: 'https://example.com/datara-showcase/register',
    is_featured: false,
    display_order: 999,
    status: 'draft',
  };

  return { eventRow, sections, items, detailSections, customMediaRows };
}

// ============================================================================
// Transactional Local PostgreSQL Helpers (via local Docker Supabase container)
// ============================================================================

const LOCAL_DB_CONTAINER = 'supabase_db_deltacce-pre-events';

function runLocalPsql(sql) {
  return execFileSync(
    'docker',
    ['exec', '-i', LOCAL_DB_CONTAINER, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1'],
    {
      input: sql,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }
  );
}

function runLocalPsqlScalar(sql) {
  return execFileSync(
    'docker',
    [
      'exec',
      '-i',
      LOCAL_DB_CONTAINER,
      'psql',
      '-U',
      'postgres',
      '-d',
      'postgres',
      '-t',
      '-A',
      '-v',
      'ON_ERROR_STOP=1',
    ],
    {
      input: sql,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }
  ).trim();
}

function buildDollarQuotedJson(payload) {
  const jsonText = JSON.stringify(payload);
  const tag = '$_datara_showcase_payload_$';
  if (jsonText.includes(tag)) {
    throw new Error('Unexpected dollar-quote tag collision in showcase payload.');
  }
  return `${tag}${jsonText}${tag}::jsonb`;
}

function collectAssetPaths(assets) {
  return [
    assets.eventPosterPath,
    assets.heroLandscape,
    assets.heroPortrait,
    assets.heroFallback,
    assets.bannerLandscape,
    assets.imageTextMedia,
    assets.textImageMedia,
    assets.videoPath,
    assets.pdfPath,
    assets.carouselFallbackPath,
    ...assets.customMediaAssets.map((entry) => entry.path),
    ...Object.values(assets.cardImagePaths),
    assets.detailHeroPath,
  ];
}

async function listPrefixPaths(supabase, cleanPrefix) {
  const found = [];
  const { data: entries } = await supabase.storage.from(STAGING_BUCKET).list(cleanPrefix);
  for (const entry of entries || []) {
    if (!entry.name) continue;
    const nextPath = `${cleanPrefix}/${entry.name}`;
    if (entry.id) {
      found.push(nextPath);
    } else {
      const nested = await listPrefixPaths(supabase, nextPath);
      found.push(...nested);
    }
  }
  return found;
}

function filterUnreferencedStagingPaths(candidatePaths) {
  if (!candidatePaths || candidatePaths.length === 0) return [];
  const payloadExpr = buildDollarQuotedJson(candidatePaths);
  const out = runLocalPsqlScalar(`
    WITH candidates AS (
      SELECT DISTINCT jsonb_array_elements_text(${payloadExpr}) AS path
    ),
    referenced AS (
      SELECT poster_path AS path FROM public.datara_events WHERE poster_bucket = 'datara-private-staging' AND poster_path IS NOT NULL
      UNION
      SELECT landscape_banner_path FROM public.datara_events WHERE landscape_banner_bucket = 'datara-private-staging' AND landscape_banner_path IS NOT NULL
      UNION
      SELECT portrait_banner_path FROM public.datara_events WHERE portrait_banner_bucket = 'datara-private-staging' AND portrait_banner_path IS NOT NULL
      UNION
      SELECT media_path FROM public.datara_event_sections WHERE media_bucket = 'datara-private-staging' AND media_path IS NOT NULL
      UNION
      SELECT landscape_banner_path FROM public.datara_event_sections WHERE landscape_banner_bucket = 'datara-private-staging' AND landscape_banner_path IS NOT NULL
      UNION
      SELECT portrait_banner_path FROM public.datara_event_sections WHERE portrait_banner_bucket = 'datara-private-staging' AND portrait_banner_path IS NOT NULL
      UNION
      SELECT image_path FROM public.datara_event_section_items WHERE image_bucket = 'datara-private-staging' AND image_path IS NOT NULL
      UNION
      SELECT landscape_banner_path FROM public.datara_event_section_items WHERE landscape_banner_bucket = 'datara-private-staging' AND landscape_banner_path IS NOT NULL
      UNION
      SELECT portrait_banner_path FROM public.datara_event_section_items WHERE portrait_banner_bucket = 'datara-private-staging' AND portrait_banner_path IS NOT NULL
      UNION
      SELECT media_path FROM public.datara_event_item_sections WHERE media_bucket = 'datara-private-staging' AND media_path IS NOT NULL
      UNION
      SELECT media_path FROM public.datara_builder_custom_media WHERE media_bucket = 'datara-private-staging' AND media_path IS NOT NULL
    )
    SELECT COALESCE(json_agg(c.path)::text, '[]')
    FROM candidates c
    LEFT JOIN referenced r ON r.path = c.path
    WHERE r.path IS NULL;
  `);
  return JSON.parse(out || '[]');
}

async function cleanupShowcase(supabase) {
  // Capture any existing custom-media staging paths before cascade delete
  const { data: existingCmRows } = await supabase
    .from('datara_builder_custom_media')
    .select('id, media_bucket, media_path')
    .eq('page_id', SHOWCASE_PAGE_ID);

  const payloadExpr = buildDollarQuotedJson({
    eventId: SHOWCASE_EVENT_ID,
    pageId: SHOWCASE_PAGE_ID,
    slug: SHOWCASE_SLUG,
  });

  const sql = `
BEGIN;
DO $_cleanup_$
DECLARE
  p jsonb := ${payloadExpr};
  v_event_id uuid := (p->>'eventId')::uuid;
  v_page_id uuid := (p->>'pageId')::uuid;
  v_slug text := p->>'slug';
  v_conflict_id uuid;
BEGIN
  SELECT id INTO v_conflict_id FROM public.datara_events WHERE slug = v_slug AND id <> v_event_id;
  IF v_conflict_id IS NOT NULL THEN
    RAISE EXCEPTION 'Refusing cleanup: slug % belongs to non-showcase event %', v_slug, v_conflict_id;
  END IF;

  DELETE FROM public.datara_builder_custom_media WHERE page_id = v_page_id;
  DELETE FROM public.datara_event_pages WHERE id = v_page_id;
  DELETE FROM public.datara_events WHERE id = v_event_id;
END $_cleanup_$;
COMMIT;
`;

  runLocalPsql(sql);

  const customMediaIds = new Set(Array.from({ length: 19 }, (_, idx) => customMediaUuid(idx + 1)));
  for (const row of existingCmRows || []) {
    if (row?.id) customMediaIds.add(row.id);
  }

  const prefixes = [
    `events/${SHOWCASE_EVENT_ID}`,
    ...Array.from({ length: 29 }, (_, idx) => `event-sections/${sectionUuid(idx + 1)}`),
    ...Array.from({ length: 12 }, (_, idx) => `event-section-items/${itemUuid(idx + 1)}`),
    ...Array.from({ length: 10 }, (_, idx) => `event-item-sections/${detailSectionUuid(idx + 1)}`),
    ...Array.from(customMediaIds, (id) => `builder-custom-media/${id}`),
  ];

  const candidatePathSet = new Set();
  for (const row of existingCmRows || []) {
    if (row?.media_bucket === STAGING_BUCKET && row?.media_path) {
      candidatePathSet.add(row.media_path);
    }
  }
  for (const cleanPrefix of prefixes) {
    const listed = await listPrefixPaths(supabase, cleanPrefix);
    for (const p of listed) candidatePathSet.add(p);
  }

  const pathsToRemove = filterUnreferencedStagingPaths(Array.from(candidatePathSet));
  if (pathsToRemove.length > 0) {
    await supabase.storage.from(STAGING_BUCKET).remove(pathsToRemove);
  }

  console.log(
    `Cleaned up showcase event (${SHOWCASE_EVENT_ID}), builder page (${SHOWCASE_PAGE_ID}), and ${pathsToRemove.length} unreferenced staged file(s).`
  );
  return { removedPaths: pathsToRemove };
}

async function seedShowcase(supabase) {
  // Run preflight check BEFORE uploading files so collisions abort without side effects.
  const preflightSql = `
DO $_preflight_$
DECLARE
  v_event_id uuid := '${SHOWCASE_EVENT_ID}';
  v_page_id uuid := '${SHOWCASE_PAGE_ID}';
  v_slug text := '${SHOWCASE_SLUG}';
  v_hit_id uuid;
  v_hit_slug text;
  v_pub_rev uuid;
  v_page_status text;
BEGIN
  SELECT id INTO v_hit_id FROM public.datara_events WHERE slug = v_slug AND id <> v_event_id;
  IF v_hit_id IS NOT NULL THEN
    RAISE EXCEPTION 'Collision detected: slug "%" belongs to non-showcase event %', v_slug, v_hit_id;
  END IF;

  SELECT slug INTO v_hit_slug FROM public.datara_events WHERE id = v_event_id AND slug <> v_slug;
  IF v_hit_slug IS NOT NULL THEN
    RAISE EXCEPTION 'Collision detected: UUID % belongs to non-showcase slug "%"', v_event_id, v_hit_slug;
  END IF;

  SELECT id, status, published_revision_id
  INTO v_hit_id, v_page_status, v_pub_rev
  FROM public.datara_event_pages
  WHERE event_id = v_event_id;

  IF v_hit_id IS NOT NULL AND v_hit_id <> v_page_id THEN
    RAISE EXCEPTION 'Collision detected: showcase event already has non-showcase page %', v_hit_id;
  END IF;

  IF v_page_status = 'published' OR v_pub_rev IS NOT NULL THEN
    RAISE EXCEPTION 'Refusing to overwrite published page state on showcase (%). Keep showcase draft-only.', v_hit_id;
  END IF;
END $_preflight_$;
`;
  runLocalPsql(preflightSql);

  const assets = await uploadShowcaseAssets(supabase);
  const { eventRow, sections, items, detailSections, customMediaRows } = buildShowcaseRecords(assets);

  const payloadExpr = buildDollarQuotedJson({
    eventRow,
    pageRow: {
      id: SHOWCASE_PAGE_ID,
      event_id: SHOWCASE_EVENT_ID,
      page_mode: 'builder',
      template_key: 'general_event',
      status: 'draft',
      draft_version: 1,
      has_unpublished_changes: true,
      settings: { showcaseTestOnly: true, defaultCurrency: 'INR' },
    },
    sections,
    items,
    detailSections,
    customMediaRows,
    detailItemId: itemUuid(1),
  });

  const sql = `
BEGIN;
DO $_seed_$
DECLARE
  p jsonb := ${payloadExpr};
  ev jsonb := p->'eventRow';
  pg jsonb := p->'pageRow';
  v_event_id uuid := (ev->>'id')::uuid;
  v_page_id uuid := (pg->>'id')::uuid;
  v_detail_item_id uuid := (p->>'detailItemId')::uuid;
  v_section_ids uuid[];
  v_item_ids uuid[];
  v_detail_ids uuid[];
  v_custom_media_ids uuid[];
BEGIN
  -- 1. Reconcile showcase event (strictly draft, is_featured = false)
  INSERT INTO public.datara_events (
    id, slug, title, subtitle, category, short_description, description,
    poster_bucket, poster_path, poster_external_url, poster_alt,
    landscape_banner_bucket, landscape_banner_path, landscape_banner_external_url, landscape_banner_alt,
    portrait_banner_bucket, portrait_banner_path, portrait_banner_external_url, portrait_banner_alt,
    start_at, end_at, date_label, timezone, venue, eligibility, registration_url,
    is_featured, display_order, status
  )
  VALUES (
    v_event_id,
    ev->>'slug',
    ev->>'title',
    ev->>'subtitle',
    ev->>'category',
    ev->>'short_description',
    ev->>'description',
    ev->>'poster_bucket',
    ev->>'poster_path',
    ev->>'poster_external_url',
    ev->>'poster_alt',
    ev->>'landscape_banner_bucket',
    ev->>'landscape_banner_path',
    ev->>'landscape_banner_external_url',
    ev->>'landscape_banner_alt',
    ev->>'portrait_banner_bucket',
    ev->>'portrait_banner_path',
    ev->>'portrait_banner_external_url',
    ev->>'portrait_banner_alt',
    (ev->>'start_at')::timestamptz,
    (ev->>'end_at')::timestamptz,
    ev->>'date_label',
    ev->>'timezone',
    ev->>'venue',
    ev->>'eligibility',
    ev->>'registration_url',
    false,
    (ev->>'display_order')::integer,
    'draft'
  )
  ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    title = EXCLUDED.title,
    subtitle = EXCLUDED.subtitle,
    category = EXCLUDED.category,
    short_description = EXCLUDED.short_description,
    description = EXCLUDED.description,
    poster_bucket = EXCLUDED.poster_bucket,
    poster_path = EXCLUDED.poster_path,
    poster_external_url = EXCLUDED.poster_external_url,
    poster_alt = EXCLUDED.poster_alt,
    landscape_banner_bucket = EXCLUDED.landscape_banner_bucket,
    landscape_banner_path = EXCLUDED.landscape_banner_path,
    landscape_banner_external_url = EXCLUDED.landscape_banner_external_url,
    landscape_banner_alt = EXCLUDED.landscape_banner_alt,
    portrait_banner_bucket = EXCLUDED.portrait_banner_bucket,
    portrait_banner_path = EXCLUDED.portrait_banner_path,
    portrait_banner_external_url = EXCLUDED.portrait_banner_external_url,
    portrait_banner_alt = EXCLUDED.portrait_banner_alt,
    start_at = EXCLUDED.start_at,
    end_at = EXCLUDED.end_at,
    date_label = EXCLUDED.date_label,
    timezone = EXCLUDED.timezone,
    venue = EXCLUDED.venue,
    eligibility = EXCLUDED.eligibility,
    registration_url = EXCLUDED.registration_url,
    is_featured = false,
    display_order = EXCLUDED.display_order,
    status = 'draft';

  -- 2. Reconcile builder page (strictly draft, no published revision)
  INSERT INTO public.datara_event_pages (
    id, event_id, page_mode, template_key, status, draft_version, has_unpublished_changes, published_revision_id, settings
  )
  VALUES (
    v_page_id,
    v_event_id,
    pg->>'page_mode',
    pg->>'template_key',
    'draft',
    1,
    true,
    NULL,
    COALESCE(pg->'settings', '{}'::jsonb)
  )
  ON CONFLICT (id) DO UPDATE SET
    page_mode = EXCLUDED.page_mode,
    template_key = EXCLUDED.template_key,
    status = 'draft',
    has_unpublished_changes = true,
    settings = EXCLUDED.settings;

  -- 3. Remove any extra leftover sections under showcase page and upsert all 29 sections
  SELECT COALESCE(array_agg((x->>'id')::uuid), ARRAY[]::uuid[])
  INTO v_section_ids
  FROM jsonb_array_elements(p->'sections') AS x;

  DELETE FROM public.datara_event_sections
  WHERE page_id = v_page_id AND NOT (id = ANY(v_section_ids));

  INSERT INTO public.datara_event_sections (
    id, page_id, section_type, eyebrow, heading, subheading, content,
    media_bucket, media_path, media_external_url, media_alt,
    landscape_banner_bucket, landscape_banner_path, landscape_banner_external_url, landscape_banner_alt,
    portrait_banner_bucket, portrait_banner_path, portrait_banner_external_url, portrait_banner_alt,
    layout_config, source_config, section_data, is_visible, display_order, status
  )
  SELECT
    (s->>'id')::uuid,
    (s->>'page_id')::uuid,
    s->>'section_type',
    s->>'eyebrow',
    s->>'heading',
    s->>'subheading',
    s->>'content',
    s->>'media_bucket',
    s->>'media_path',
    s->>'media_external_url',
    s->>'media_alt',
    s->>'landscape_banner_bucket',
    s->>'landscape_banner_path',
    s->>'landscape_banner_external_url',
    s->>'landscape_banner_alt',
    s->>'portrait_banner_bucket',
    s->>'portrait_banner_path',
    s->>'portrait_banner_external_url',
    s->>'portrait_banner_alt',
    COALESCE(s->'layout_config', '{}'::jsonb),
    COALESCE(s->'source_config', '{}'::jsonb),
    COALESCE(s->'section_data', '{}'::jsonb),
    COALESCE((s->>'is_visible')::boolean, true),
    COALESCE((s->>'display_order')::integer, 0),
    'draft'
  FROM jsonb_array_elements(p->'sections') AS s
  ON CONFLICT (id) DO UPDATE SET
    page_id = EXCLUDED.page_id,
    section_type = EXCLUDED.section_type,
    eyebrow = EXCLUDED.eyebrow,
    heading = EXCLUDED.heading,
    subheading = EXCLUDED.subheading,
    content = EXCLUDED.content,
    media_bucket = EXCLUDED.media_bucket,
    media_path = EXCLUDED.media_path,
    media_external_url = EXCLUDED.media_external_url,
    media_alt = EXCLUDED.media_alt,
    landscape_banner_bucket = EXCLUDED.landscape_banner_bucket,
    landscape_banner_path = EXCLUDED.landscape_banner_path,
    landscape_banner_external_url = EXCLUDED.landscape_banner_external_url,
    landscape_banner_alt = EXCLUDED.landscape_banner_alt,
    portrait_banner_bucket = EXCLUDED.portrait_banner_bucket,
    portrait_banner_path = EXCLUDED.portrait_banner_path,
    portrait_banner_external_url = EXCLUDED.portrait_banner_external_url,
    portrait_banner_alt = EXCLUDED.portrait_banner_alt,
    layout_config = EXCLUDED.layout_config,
    source_config = EXCLUDED.source_config,
    section_data = EXCLUDED.section_data,
    is_visible = EXCLUDED.is_visible,
    display_order = EXCLUDED.display_order,
    status = 'draft';

  -- 4. Reconcile all 12 Card Collection items across 4 layouts and 5 actions
  SELECT COALESCE(array_agg((x->>'id')::uuid), ARRAY[]::uuid[])
  INTO v_item_ids
  FROM jsonb_array_elements(p->'items') AS x;

  DELETE FROM public.datara_event_section_items
  WHERE page_id = v_page_id AND NOT (id = ANY(v_item_ids));

  INSERT INTO public.datara_event_section_items (
    id, page_id, section_id, card_type, title, slug, subtitle,
    short_description, full_description, badge, icon,
    item_date, start_time, end_time, timezone, venue, metadata,
    image_bucket, image_path, image_external_url, image_alt,
    landscape_banner_bucket, landscape_banner_path, landscape_banner_external_url, landscape_banner_alt,
    portrait_banner_bucket, portrait_banner_path, portrait_banner_external_url, portrait_banner_alt,
    action_type, action_label, action_url, action_target_section_id,
    detail_page_enabled, detail_settings, is_visible, display_order, status
  )
  SELECT
    (i->>'id')::uuid,
    (i->>'page_id')::uuid,
    (i->>'section_id')::uuid,
    i->>'card_type',
    i->>'title',
    i->>'slug',
    i->>'subtitle',
    i->>'short_description',
    i->>'full_description',
    i->>'badge',
    i->>'icon',
    NULLIF(i->>'item_date', '')::date,
    NULLIF(i->>'start_time', '')::time,
    NULLIF(i->>'end_time', '')::time,
    COALESCE(NULLIF(i->>'timezone', ''), 'Asia/Kolkata'),
    i->>'venue',
    COALESCE(i->'metadata', '{}'::jsonb),
    i->>'image_bucket',
    i->>'image_path',
    i->>'image_external_url',
    i->>'image_alt',
    i->>'landscape_banner_bucket',
    i->>'landscape_banner_path',
    i->>'landscape_banner_external_url',
    i->>'landscape_banner_alt',
    i->>'portrait_banner_bucket',
    i->>'portrait_banner_path',
    i->>'portrait_banner_external_url',
    i->>'portrait_banner_alt',
    i->>'action_type',
    i->>'action_label',
    i->>'action_url',
    NULLIF(i->>'action_target_section_id', '')::uuid,
    COALESCE((i->>'detail_page_enabled')::boolean, false),
    COALESCE(i->'detail_settings', '{}'::jsonb),
    COALESCE((i->>'is_visible')::boolean, true),
    COALESCE((i->>'display_order')::integer, 0),
    'draft'
  FROM jsonb_array_elements(p->'items') AS i
  ON CONFLICT (id) DO UPDATE SET
    page_id = EXCLUDED.page_id,
    section_id = EXCLUDED.section_id,
    card_type = EXCLUDED.card_type,
    title = EXCLUDED.title,
    slug = EXCLUDED.slug,
    subtitle = EXCLUDED.subtitle,
    short_description = EXCLUDED.short_description,
    full_description = EXCLUDED.full_description,
    badge = EXCLUDED.badge,
    icon = EXCLUDED.icon,
    item_date = EXCLUDED.item_date,
    start_time = EXCLUDED.start_time,
    end_time = EXCLUDED.end_time,
    timezone = EXCLUDED.timezone,
    venue = EXCLUDED.venue,
    metadata = EXCLUDED.metadata,
    image_bucket = EXCLUDED.image_bucket,
    image_path = EXCLUDED.image_path,
    image_external_url = EXCLUDED.image_external_url,
    image_alt = EXCLUDED.image_alt,
    landscape_banner_bucket = EXCLUDED.landscape_banner_bucket,
    landscape_banner_path = EXCLUDED.landscape_banner_path,
    landscape_banner_external_url = EXCLUDED.landscape_banner_external_url,
    landscape_banner_alt = EXCLUDED.landscape_banner_alt,
    portrait_banner_bucket = EXCLUDED.portrait_banner_bucket,
    portrait_banner_path = EXCLUDED.portrait_banner_path,
    portrait_banner_external_url = EXCLUDED.portrait_banner_external_url,
    portrait_banner_alt = EXCLUDED.portrait_banner_alt,
    action_type = EXCLUDED.action_type,
    action_label = EXCLUDED.action_label,
    action_url = EXCLUDED.action_url,
    action_target_section_id = EXCLUDED.action_target_section_id,
    detail_page_enabled = EXCLUDED.detail_page_enabled,
    detail_settings = EXCLUDED.detail_settings,
    is_visible = EXCLUDED.is_visible,
    display_order = EXCLUDED.display_order,
    status = 'draft';

  -- 5. Reconcile 10 independent Card Detail Sections inside Card 1
  SELECT COALESCE(array_agg((x->>'id')::uuid), ARRAY[]::uuid[])
  INTO v_detail_ids
  FROM jsonb_array_elements(p->'detailSections') AS x;

  DELETE FROM public.datara_event_item_sections
  WHERE item_id = v_detail_item_id AND NOT (id = ANY(v_detail_ids));

  INSERT INTO public.datara_event_item_sections (
    id, item_id, section_type, eyebrow, heading, subheading, content,
    media_bucket, media_path, media_external_url, media_alt,
    layout_config, source_config, section_data, is_visible, display_order, status
  )
  SELECT
    (d->>'id')::uuid,
    (d->>'item_id')::uuid,
    d->>'section_type',
    d->>'eyebrow',
    d->>'heading',
    d->>'subheading',
    d->>'content',
    d->>'media_bucket',
    d->>'media_path',
    d->>'media_external_url',
    d->>'media_alt',
    COALESCE(d->'layout_config', '{}'::jsonb),
    COALESCE(d->'source_config', '{}'::jsonb),
    COALESCE(d->'section_data', '{}'::jsonb),
    COALESCE((d->>'is_visible')::boolean, true),
    COALESCE((d->>'display_order')::integer, 0),
    'draft'
  FROM jsonb_array_elements(p->'detailSections') AS d
  ON CONFLICT (id) DO UPDATE SET
    item_id = EXCLUDED.item_id,
    section_type = EXCLUDED.section_type,
    eyebrow = EXCLUDED.eyebrow,
    heading = EXCLUDED.heading,
    subheading = EXCLUDED.subheading,
    content = EXCLUDED.content,
    media_bucket = EXCLUDED.media_bucket,
    media_path = EXCLUDED.media_path,
    media_external_url = EXCLUDED.media_external_url,
    media_alt = EXCLUDED.media_alt,
    layout_config = EXCLUDED.layout_config,
    source_config = EXCLUDED.source_config,
    section_data = EXCLUDED.section_data,
    is_visible = EXCLUDED.is_visible,
    display_order = EXCLUDED.display_order,
    status = 'draft';

  -- 6. Reconcile normalized custom media rows (datara_builder_custom_media)
  SELECT COALESCE(array_agg((x->>'id')::uuid), ARRAY[]::uuid[])
  INTO v_custom_media_ids
  FROM jsonb_array_elements(p->'customMediaRows') AS x;

  DELETE FROM public.datara_builder_custom_media
  WHERE page_id = v_page_id AND NOT (id = ANY(v_custom_media_ids));

  INSERT INTO public.datara_builder_custom_media (
    id, page_id, parent_scope, section_id, item_section_id,
    section_type, item_key, slot,
    media_bucket, media_path, media_external_url,
    alt_text, mime_type, file_size_bytes, status
  )
  SELECT
    (m->>'id')::uuid,
    (m->>'page_id')::uuid,
    m->>'parent_scope',
    NULLIF(m->>'section_id', '')::uuid,
    NULLIF(m->>'item_section_id', '')::uuid,
    m->>'section_type',
    m->>'item_key',
    m->>'slot',
    m->>'media_bucket',
    m->>'media_path',
    m->>'media_external_url',
    m->>'alt_text',
    m->>'mime_type',
    NULLIF(m->>'file_size_bytes', '')::bigint,
    'draft'
  FROM jsonb_array_elements(p->'customMediaRows') AS m
  ON CONFLICT (id) DO UPDATE SET
    page_id = EXCLUDED.page_id,
    parent_scope = EXCLUDED.parent_scope,
    section_id = EXCLUDED.section_id,
    item_section_id = EXCLUDED.item_section_id,
    section_type = EXCLUDED.section_type,
    item_key = EXCLUDED.item_key,
    slot = EXCLUDED.slot,
    media_bucket = EXCLUDED.media_bucket,
    media_path = EXCLUDED.media_path,
    media_external_url = EXCLUDED.media_external_url,
    alt_text = EXCLUDED.alt_text,
    mime_type = EXCLUDED.mime_type,
    file_size_bytes = EXCLUDED.file_size_bytes,
    status = 'draft';
END $_seed_$;
COMMIT;
`;

  runLocalPsql(sql);

  const distinctTypes = new Set(sections.map((s) => s.section_type));
  const uploadedAssetCount = collectAssetPaths(assets).length;
  const summary = {
    status: 'ok',
    event: { id: SHOWCASE_EVENT_ID, slug: SHOWCASE_SLUG, status: 'draft', is_featured: false },
    page: { id: SHOWCASE_PAGE_ID, status: 'draft', mode: 'builder' },
    topLevelSections: sections.length,
    distinctSectionTypes: distinctTypes.size,
    cardItems: items.length,
    detailPageItemSlug: 'innovation-lab-sprint',
    detailPageSections: detailSections.length,
    customMediaRows: customMediaRows.length,
    stagingBucket: STAGING_BUCKET,
    stagedAssetFiles: uploadedAssetCount,
  };
  console.log(JSON.stringify(summary, null, 2));
  return summary;
}

async function runDisposableVerify(supabase) {
  const getRealShowcaseSnapshot = () =>
    JSON.parse(
      runLocalPsqlScalar(`
        SELECT json_build_object(
          'events', (SELECT count(*) FROM public.datara_events WHERE id = '${DEFAULT_TARGET.eventId}'::uuid),
          'cm_total', (SELECT count(*) FROM public.datara_builder_custom_media WHERE page_id = '${DEFAULT_TARGET.pageId}'::uuid),
          'cm_staging', (SELECT count(*) FROM public.datara_builder_custom_media WHERE page_id = '${DEFAULT_TARGET.pageId}'::uuid AND media_bucket = 'datara-private-staging'),
          'cm_public', (SELECT count(*) FROM public.datara_builder_custom_media WHERE page_id = '${DEFAULT_TARGET.pageId}'::uuid AND media_bucket = 'datara-public-media')
        )::text;
      `)
    );

  const beforeReal = getRealShowcaseSnapshot();
  setActiveTarget(DISPOSABLE_VERIFY_TARGET);

  try {
    // 1. Fresh seed
    const firstRun = await seedShowcase(supabase);
    // 2. Idempotent rerun
    const secondRun = await seedShowcase(supabase);
    if (firstRun.customMediaRows !== 19 || secondRun.customMediaRows !== 19) {
      throw new Error(`Expected 19 customMediaRows, got ${firstRun.customMediaRows} / ${secondRun.customMediaRows}`);
    }

    // 3. Assert 0 raw staging keys in section_data and 19 normalized custom_media rows
    const parityCheck = JSON.parse(
      runLocalPsqlScalar(`
        SELECT json_build_object(
          'cm_count', (SELECT count(*) FROM public.datara_builder_custom_media WHERE page_id = '${DISPOSABLE_VERIFY_TARGET.pageId}'::uuid),
          'cm_staging_count', (SELECT count(*) FROM public.datara_builder_custom_media WHERE page_id = '${DISPOSABLE_VERIFY_TARGET.pageId}'::uuid AND media_bucket = 'datara-private-staging'),
          'sec_raw_staging', (
            SELECT count(*) FROM public.datara_event_sections
            WHERE page_id = '${DISPOSABLE_VERIFY_TARGET.pageId}'::uuid
              AND (section_data::text ~ 'datara-private-staging' OR section_data::text ~ '(Bucket|Path)"')
          ),
          'item_sec_raw_staging', (
            SELECT count(*) FROM public.datara_event_item_sections dis
            JOIN public.datara_event_section_items di ON di.id = dis.item_id
            WHERE di.page_id = '${DISPOSABLE_VERIFY_TARGET.pageId}'::uuid
              AND (dis.section_data::text ~ 'datara-private-staging' OR dis.section_data::text ~ '(Bucket|Path)"')
          )
        )::text;
      `)
    );

    if (
      parityCheck.cm_count !== 19 ||
      parityCheck.cm_staging_count !== 19 ||
      parityCheck.sec_raw_staging !== 0 ||
      parityCheck.item_sec_raw_staging !== 0
    ) {
      throw new Error(`Normalized parity check failed: ${JSON.stringify(parityCheck)}`);
    }

    // 4. Verify staged custom media files exist in Storage
    for (let idx = 1; idx <= 19; idx += 1) {
      const files = await listPrefixPaths(supabase, `builder-custom-media/${customMediaUuid(idx)}`);
      if (files.length !== 1) {
        throw new Error(`Expected 1 staging object for ${customMediaUuid(idx)}, found ${files.length}`);
      }
    }

    console.log(JSON.stringify({ disposableSeedVerify: 'ok', parityCheck }, null, 2));
  } finally {
    // 5. Run cleanupShowcase on disposable fixture cleanly even on failure
    const cleanupResult = await cleanupShowcase(supabase);

    const postCleanupCheck = JSON.parse(
      runLocalPsqlScalar(`
        SELECT json_build_object(
          'events', (SELECT count(*) FROM public.datara_events WHERE id = '${DISPOSABLE_VERIFY_TARGET.eventId}'::uuid),
          'pages', (SELECT count(*) FROM public.datara_event_pages WHERE id = '${DISPOSABLE_VERIFY_TARGET.pageId}'::uuid),
          'cm', (SELECT count(*) FROM public.datara_builder_custom_media WHERE page_id = '${DISPOSABLE_VERIFY_TARGET.pageId}'::uuid)
        )::text;
      `)
    );
    if (postCleanupCheck.events !== 0 || postCleanupCheck.pages !== 0 || postCleanupCheck.cm !== 0) {
      throw new Error(`Disposable cleanup left rows behind: ${JSON.stringify(postCleanupCheck)}`);
    }

    const afterReal = getRealShowcaseSnapshot();
    if (JSON.stringify(beforeReal) !== JSON.stringify(afterReal)) {
      throw new Error(`Real showcase changed unexpectedly! Before=${JSON.stringify(beforeReal)}, After=${JSON.stringify(afterReal)}`);
    }

    setActiveTarget(DEFAULT_TARGET);
    console.log(
      JSON.stringify(
        {
          disposableCleanupVerify: 'ok',
          removedFiles: cleanupResult.removedPaths.length,
          postCleanupCheck,
          realShowcaseUnchanged: afterReal,
        },
        null,
        2
      )
    );
  }
}

(async () => {
  try {
    const { url, serviceKey } = resolveLocalSupabaseConfig();
    const supabase = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    if (process.argv.includes('--disposable-verify')) {
      await runDisposableVerify(supabase);
    } else if (process.argv.includes('--cleanup')) {
      await cleanupShowcase(supabase);
    } else {
      await seedShowcase(supabase);
    }
  } catch (err) {
    const stderr = err?.stderr ? `\n${err.stderr.toString()}` : '';
    console.error(`[seed_datara_showcase_event] ERROR: ${err.message}${stderr}`);
    process.exit(1);
  }
})();
