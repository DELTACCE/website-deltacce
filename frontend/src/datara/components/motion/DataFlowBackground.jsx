import React, { useEffect, useRef } from 'react';

const PALETTE = {
  magenta: '230, 28, 122',
  violet: '155, 86, 224',
  deepViolet: '91, 30, 132',
  yellow: '245, 225, 27',
  white: '255, 253, 247',
};

function getResponsiveConfig(width, variant) {
  const isSubtle = variant === 'subtle';

  let tier = 'desktop';
  if (width < 640) tier = 'mobile';
  else if (width < 1024) tier = 'tablet';

  const presets = {
    mobile: {
      streams: isSubtle ? 4 : 5,
      packets: isSubtle ? 10 : 18,
      nodes: isSubtle ? 14 : 22,
      linkDist: 132,
      maxSignals: 5,
    },
    tablet: {
      streams: isSubtle ? 5 : 7,
      packets: isSubtle ? 14 : 24,
      nodes: isSubtle ? 18 : 30,
      linkDist: 162,
      maxSignals: 8,
    },
    desktop: {
      streams: isSubtle ? 5 : 8,
      packets: isSubtle ? 18 : 32,
      nodes: isSubtle ? 22 : 38,
      linkDist: 190,
      maxSignals: 12,
    },
  };

  const base = presets[tier];

  return {
    ...base,
    streamAlpha: isSubtle ? 0.16 : 0.28,
    nodeAlpha: isSubtle ? 0.42 : 0.78,
    edgeAlpha: isSubtle ? 0.15 : 0.26,
    packetAlpha: isSubtle ? 0.56 : 0.9,
    bendStrength: isSubtle ? 12 : 24,
    nodePull: isSubtle ? 9 : 18,
  };
}

function wrapMod(val, period) {
  return ((val % period) + period) % period;
}

function evalQuadBezier(p0x, p0y, cx, cy, p1x, p1y, t) {
  const mt = 1 - t;
  return {
    x: mt * mt * p0x + 2 * mt * t * cx + t * t * p1x,
    y: mt * mt * p0y + 2 * mt * t * cy + t * t * p1y,
  };
}

/**
 * DataFlowBackground — "The Living Data Network"
 *
 * Continuous multi-depth Data Science network background:
 * - Organic curved spline data streams carrying luminous packets & ribbon trails
 * - Structured hub-and-spoke constellation nodes across 3 depth parallax planes
 * - Smooth spring-damper pointer deflection & edge-propagating neural pulses
 * - Scroll-coupled vertical continuity across all sections of eligible pages
 * - Zero cursor-following spotlight, glow circle, or hard jump
 */
export default function DataFlowBackground({
  variant = 'ecosystem',
  className = '',
  fixedLayer = false,
}) {
  const rootRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return undefined;

    const motionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    const coarsePointerQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null;

    let reducedMotion = Boolean(motionQuery && motionQuery.matches);
    const isCoarsePointer = Boolean(coarsePointerQuery && coarsePointerQuery.matches);

    const isJsdom =
      typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);
    const hasMockedGetContext = Boolean(
      (canvas.getContext && canvas.getContext._isMockFunction) ||
        (typeof HTMLCanvasElement !== 'undefined' &&
          HTMLCanvasElement.prototype.getContext &&
          HTMLCanvasElement.prototype.getContext._isMockFunction)
    );

    let ctx = null;
    if (!isJsdom || hasMockedGetContext) {
      try {
        ctx = canvas.getContext('2d');
      } catch {
        ctx = null;
      }
      if (
        !ctx ||
        typeof ctx.clearRect !== 'function' ||
        typeof ctx.quadraticCurveTo !== 'function' ||
        typeof ctx.createLinearGradient !== 'function'
      ) {
        ctx = null;
      }
    }

    let width = 0;
    let height = 0;
    let wrapHeight = 960;
    let dpr = 1;
    let cfg = getResponsiveConfig(1024, variant);

    let streams = [];
    let packets = [];
    let nodes = [];
    let signals = [];
    let rafId = null;
    let lastFrameTime = 0;
    let nextAutoPulseAt = 0;

    // Smooth scroll & damped pointer state
    let targetScrollY = typeof window !== 'undefined' ? window.scrollY || 0 : 0;
    let smoothScrollY = targetScrollY;
    let pointerInside = false;
    let lastPointerMoveTime = 0;
    let targetX = 0.5;
    let targetY = 0.45;
    let smoothX = 0.5;
    let smoothY = 0.45;
    let pointerInfluence = 0;

    const buildNetwork = () => {
      const rect = root.getBoundingClientRect();
      width = Math.max(320, Math.round(rect.width || window.innerWidth || 1024));
      height = Math.max(240, Math.round(rect.height || window.innerHeight || 680));
      wrapHeight = Math.max(height * 1.45, 920);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      cfg = getResponsiveConfig(width, variant);

      if (ctx) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        if (typeof ctx.setTransform === 'function') {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      }

      const streamColors = [
        PALETTE.magenta,
        PALETTE.violet,
        PALETTE.yellow,
        PALETTE.violet,
        PALETTE.white,
      ];

      streams = Array.from({ length: cfg.streams }, (_, i) => {
        const band = (i + 0.65) / (cfg.streams + 0.35);
        const depth = i % 2 === 0 ? 0.25 : 0.14;
        return {
          baseY: height * band,
          depth,
          amp1: height * (0.044 + (i % 3) * 0.018),
          amp2: height * (0.018 + ((i + 1) % 2) * 0.012),
          freq1: (Math.PI * 2) / (width * (0.86 + (i % 3) * 0.2)),
          freq2: (Math.PI * 2) / (width * (0.42 + (i % 2) * 0.16)),
          phase: i * 1.15,
          driftSpeed: 0.00025 + (i % 3) * 0.00008,
          color: streamColors[i % streamColors.length],
        };
      });

      packets = Array.from({ length: cfg.packets }, (_, i) => {
        const streamIdx = i % streams.length;
        const isPulse = i % 4 === 0;
        return {
          streamIdx,
          t: (i / cfg.packets) % 1,
          speed: isPulse ? 0.00009 + (i % 3) * 0.00002 : 0.000052 + (i % 4) * 0.000015,
          offsetY: ((i % 5) - 2) * 2.4,
          smoothOffsetY: ((i % 5) - 2) * 2.4,
          radius: isPulse ? 2.7 : 1.5 + (i % 3) * 0.35,
          trailLen: isPulse ? 84 : 44 + (i % 3) * 10,
          isPulse,
          color: isPulse
            ? PALETTE.yellow
            : i % 2 === 0
              ? PALETTE.magenta
              : PALETTE.white,
        };
      });

      // Multi-depth structured constellation: hub nodes (i % 6 === 0) + interconnected relays
      nodes = Array.from({ length: cfg.nodes }, (_, i) => {
        const s = i + 1;
        const depthTier = i % 3;
        const parallax = depthTier === 0 ? 0.12 : depthTier === 1 ? 0.28 : 0.44;
        const isHub = i % 6 === 0;
        const homeX = (((s * 83 + i * 19) % 94) + 3) / 100 * width;
        const homeY = (((s * 59 + i * 31) % 94) + 3) / 100 * wrapHeight;
        return {
          id: i,
          isHub,
          homeX,
          homeY,
          x: homeX,
          y: homeY,
          depthTier,
          parallax,
          ox: 0,
          oy: 0,
          vx: 0,
          vy: 0,
          phase: s * 0.77,
          orbitRx: 8 + depthTier * 4.5,
          orbitRy: 6 + depthTier * 4,
          speed: 0.00032 + (i % 4) * 0.00009,
          radius: isHub ? 3.2 : 1.65 + depthTier * 0.4,
          color: isHub
            ? PALETTE.yellow
            : i % 2 === 0
              ? PALETTE.magenta
              : PALETTE.white,
          excitation: isHub ? 0.2 : 0,
          cooldownUntil: 0,
        };
      });

      signals = [];
    };

    const evalStreamY = (stream, x, now, cursorX, cursorY, influenceR) => {
      const scrollShift = wrapMod(smoothScrollY * stream.depth, height * 0.68);
      const rawBase =
        stream.baseY -
        scrollShift * 0.28 +
        Math.sin(x * stream.freq1 + stream.phase + now * stream.driftSpeed) * stream.amp1 +
        Math.cos(x * stream.freq2 - stream.phase * 0.7 + now * stream.driftSpeed * 1.2) *
          stream.amp2;

      if (pointerInfluence <= 0.005) return rawBase;

      const dx = x - cursorX;
      const dy = rawBase - cursorY;
      const distSq = dx * dx + dy * dy;
      if (distSq >= influenceR * influenceR) return rawBase;

      // Smooth C1 deflection curve without jump across dy === 0
      const sigma = influenceR * 0.46;
      const gaussian = Math.exp(-distSq / (2 * sigma * sigma));
      const smoothSign = dy / Math.sqrt(dy * dy + 74 * 74);
      return rawBase + smoothSign * gaussian * cfg.bendStrength * pointerInfluence;
    };

    const drawSmoothStreamSpline = (points) => {
      if (points.length < 2) return;
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length - 1; i += 1) {
        const midX = (points[i].x + points[i + 1].x) * 0.5;
        const midY = (points[i].y + points[i + 1].y) * 0.5;
        ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
      }
      const last = points[points.length - 1];
      ctx.lineTo(last.x, last.y);
    };

    const getEdgeCurveControlPoint = (a, b) => {
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.sqrt(dx * dx + dy * dy) || 1;
      const curveSign = (a.id + b.id) % 2 === 0 ? 1 : -1;
      const bend = Math.min(26, len * 0.13) * curveSign;
      return {
        cx: mx - (dy / len) * bend,
        cy: my + (dx / len) * bend,
      };
    };

    const emitSignalFromNode = (sourceNode, hopsLeft, now, baseColor) => {
      if (signals.length >= cfg.maxSignals) return;
      const maxDistSq = cfg.linkDist * cfg.linkDist;
      const candidates = [];
      for (let i = 0; i < nodes.length; i += 1) {
        const other = nodes[i];
        if (other.id === sourceNode.id) continue;
        const dx = other.x - sourceNode.x;
        const dy = other.y - sourceNode.y;
        const dSq = dx * dx + dy * dy;
        if (dSq > 120 && dSq < maxDistSq) {
          candidates.push(other);
        }
      }
      if (!candidates.length) return;
      const target = candidates[(sourceNode.id + Math.floor(now * 0.013)) % candidates.length];
      signals.push({
        fromId: sourceNode.id,
        toId: target.id,
        progress: 0,
        speed: 0.00125 + sourceNode.depthTier * 0.00022,
        hopsLeft,
        color: baseColor || (sourceNode.isHub ? PALETTE.yellow : PALETTE.magenta),
      });
    };

    const drawFrame = (now, dt) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      const frameScale = Math.min(2.5, dt / 16.67);
      const cursorX = smoothX * width;
      const cursorY = smoothY * height;
      const influenceR = Math.min(280, Math.max(170, width * 0.26));
      const influenceSq = influenceR * influenceR;

      // 1. Curved Organic Data Streams (smooth quadratic spline interpolation)
      const sampleCount = 24;
      const stepX = width / sampleCount;
      for (let i = 0; i < streams.length; i += 1) {
        const s = streams[i];
        const pts = [];
        for (let k = 0; k <= sampleCount; k += 1) {
          const x = k * stepX;
          pts.push({
            x,
            y: evalStreamY(s, x, now, cursorX, cursorY, influenceR),
          });
        }
        drawSmoothStreamSpline(pts);
        ctx.strokeStyle = `rgba(${s.color}, ${cfg.streamAlpha})`;
        ctx.lineWidth = s.depth > 0.2 ? 1.45 : 1.0;
        ctx.stroke();
      }

      // 2. Neural Network Nodes & Hub Ringed Topology
      const springK = 0.044 * frameScale;
      const damping = Math.pow(0.85, frameScale);

      for (let i = 0; i < nodes.length; i += 1) {
        const n = nodes[i];
        const driftX = reducedMotion
          ? 0
          : Math.sin(now * n.speed + n.phase) * n.orbitRx;
        const driftY = reducedMotion
          ? 0
          : Math.cos(now * n.speed * 0.86 + n.phase) * n.orbitRy;

        const wrappedY =
          wrapMod(n.homeY - smoothScrollY * n.parallax, wrapHeight) - 80;
        const baseX = n.homeX + driftX;
        const baseY = wrappedY + driftY;

        let targetOx = 0;
        let targetOy = 0;
        let targetExcite = n.isHub ? 0.14 : 0;

        if (!reducedMotion && pointerInfluence > 0.005) {
          const dx = cursorX - baseX;
          const dy = cursorY - baseY;
          const distSq = dx * dx + dy * dy;
          if (distSq < influenceSq && distSq > 1) {
            const dist = Math.sqrt(distSq);
            const falloff = 1 - dist / influenceR;
            const eased = falloff * falloff;
            targetExcite = Math.max(targetExcite, eased * pointerInfluence * 0.95);
            targetOx = (dx / dist) * cfg.nodePull * eased * pointerInfluence;
            targetOy = (dy / dist) * cfg.nodePull * eased * pointerInfluence;

            if (falloff > 0.56 && now > n.cooldownUntil && pointerInfluence > 0.3) {
              n.cooldownUntil = now + 980;
              emitSignalFromNode(n, 2, now, PALETTE.yellow);
            }
          }
        }

        if (reducedMotion) {
          n.ox = 0;
          n.oy = 0;
          n.vx = 0;
          n.vy = 0;
          n.excitation = n.isHub ? 0.15 : 0;
        } else {
          n.vx = (n.vx + (targetOx - n.ox) * springK) * damping;
          n.vy = (n.vy + (targetOy - n.oy) * springK) * damping;
          n.ox += n.vx * frameScale;
          n.oy += n.vy * frameScale;

          if (targetExcite > n.excitation) {
            n.excitation += (targetExcite - n.excitation) * Math.min(1, 0.12 * frameScale);
          } else {
            const floor = n.isHub ? 0.12 : 0;
            n.excitation = Math.max(floor, n.excitation * Math.pow(0.955, frameScale));
          }
        }

        n.x = baseX + n.ox;
        n.y = baseY + n.oy;
      }

      // Autonomous organic pulse emission so data travels continuously along edges
      if (!reducedMotion && now > nextAutoPulseAt && nodes.length > 0) {
        nextAutoPulseAt = now + 820;
        const idx = Math.floor((now * 0.009) % nodes.length);
        const seedNode = nodes[idx];
        if (seedNode && seedNode.y > 0 && seedNode.y < height) {
          emitSignalFromNode(seedNode, 2, now, seedNode.isHub ? PALETTE.yellow : PALETTE.magenta);
        }
      }

      // 3. Curved Neural Connections
      const maxEdgeDistSq = cfg.linkDist * cfg.linkDist;
      for (let i = 0; i < nodes.length; i += 1) {
        const a = nodes[i];
        if (a.y < -140 || a.y > height + 140) continue;
        for (let j = i + 1; j < nodes.length; j += 1) {
          const b = nodes[j];
          if (b.y < -140 || b.y > height + 140) continue;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dSq = dx * dx + dy * dy;
          if (dSq < maxEdgeDistSq) {
            const distRatio = 1 - Math.sqrt(dSq) / cfg.linkDist;
            const boost = Math.min(1, (a.excitation + b.excitation) * 0.58);
            const depthDim = a.depthTier === 0 && b.depthTier === 0 ? 0.72 : 1;
            const alpha = Math.min(
              0.68,
              distRatio * (cfg.edgeAlpha + boost * 0.28) * depthDim
            );
            const { cx, cy } = getEdgeCurveControlPoint(a, b);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.quadraticCurveTo(cx, cy, b.x, b.y);
            ctx.strokeStyle = `rgba(${boost > 0.22 ? PALETTE.magenta : PALETTE.violet}, ${alpha})`;
            ctx.lineWidth = boost > 0.22 ? 1.35 : 0.9;
            ctx.stroke();
          }
        }
      }

      // 4. Travelling Edge Signals (directional pulses flowing from node to node)
      if (!reducedMotion) {
        for (let s = signals.length - 1; s >= 0; s -= 1) {
          const sig = signals[s];
          const fromNode = nodes[sig.fromId];
          const toNode = nodes[sig.toId];
          if (!fromNode || !toNode) {
            signals.splice(s, 1);
            continue;
          }

          sig.progress += sig.speed * dt;
          if (sig.progress >= 1) {
            toNode.excitation = Math.min(1, toNode.excitation + 0.62);
            if (sig.hopsLeft > 0) {
              emitSignalFromNode(toNode, sig.hopsLeft - 1, now, sig.color);
            }
            signals.splice(s, 1);
            continue;
          }

          const { cx, cy } = getEdgeCurveControlPoint(fromNode, toNode);
          const easedT = sig.progress * sig.progress * (3 - 2 * sig.progress);
          const pt = evalQuadBezier(
            fromNode.x,
            fromNode.y,
            cx,
            cy,
            toNode.x,
            toNode.y,
            easedT
          );

          const fade = Math.sin(sig.progress * Math.PI);
          const sigAlpha = Math.min(0.95, fade * 0.92);

          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 5.2, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${sig.color}, ${sigAlpha * 0.28})`;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.3, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${PALETTE.white}, ${sigAlpha})`;
          ctx.fill();
        }
      }

      // 5. Render Constellation Hubs & Relay Nodes
      for (let i = 0; i < nodes.length; i += 1) {
        const n = nodes[i];
        if (n.y < -60 || n.y > height + 60) continue;
        const alpha = Math.min(0.95, cfg.nodeAlpha + n.excitation * 0.28);
        const radius = n.radius + n.excitation * 0.85;

        if (n.isHub) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, radius * 2.8, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${PALETTE.magenta}, ${Math.min(0.55, alpha * 0.45)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        } else if (n.excitation > 0.14) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, radius * 2.4, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${n.color}, ${alpha * 0.22})`;
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(n.x, n.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${n.color}, ${alpha})`;
        ctx.fill();
      }

      // 6. Travelling Data Stream Packets + Luminous Tapered Trails
      for (let i = 0; i < packets.length; i += 1) {
        const p = packets[i];
        const s = streams[p.streamIdx];
        if (!s) continue;

        if (!reducedMotion) {
          p.t += p.speed * dt;
          if (p.t > 1.06) p.t = -0.06;
        }

        const x = p.t * width;
        const streamYAtX = evalStreamY(s, x, now, cursorX, cursorY, influenceR);

        let pointerProx = 0;
        let extraOffset = p.offsetY;
        if (pointerInfluence > 0.005) {
          const pdx = x - cursorX;
          const pdy = streamYAtX - cursorY;
          const pDistSq = pdx * pdx + pdy * pdy;
          if (pDistSq < influenceSq) {
            const pFalloff = 1 - Math.sqrt(pDistSq) / influenceR;
            pointerProx = pFalloff * pFalloff * pointerInfluence;
            const softDir = pdy / Math.sqrt(pdy * pdy + 64 * 64);
            extraOffset = p.offsetY + softDir * 8 * pointerProx;
          }
        }

        p.smoothOffsetY +=
          (extraOffset - p.smoothOffsetY) * Math.min(1, 0.11 * frameScale);

        const y = streamYAtX + p.smoothOffsetY;

        let edgeFade = 1;
        if (p.t < 0.08) edgeFade = Math.max(0, (p.t + 0.04) / 0.12);
        else if (p.t > 0.92) edgeFade = Math.max(0, (1.04 - p.t) / 0.12);

        const baseAlpha = Math.min(
          0.95,
          (cfg.packetAlpha + pointerProx * 0.16) * edgeFade
        );
        if (baseAlpha <= 0.02) continue;

        const tailX = x - p.trailLen;
        const tailY =
          evalStreamY(s, tailX, now, cursorX, cursorY, influenceR) + p.smoothOffsetY;
        const midX = (tailX + x) * 0.5;
        const midY =
          evalStreamY(s, midX, now, cursorX, cursorY, influenceR) + p.smoothOffsetY;

        const grad = ctx.createLinearGradient(tailX, tailY, x, y);
        let stroke = `rgba(${p.color}, ${baseAlpha})`;
        if (grad && typeof grad.addColorStop === 'function') {
          grad.addColorStop(0, `rgba(${p.color}, 0)`);
          grad.addColorStop(1, `rgba(${p.color}, ${baseAlpha})`);
          stroke = grad;
        }

        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.quadraticCurveTo(midX, midY, x, y);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = p.isPulse ? 2.4 : 1.3;
        ctx.stroke();

        if (p.isPulse) {
          ctx.beginPath();
          ctx.arc(x, y, p.radius * 2.5, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${p.color}, ${baseAlpha * 0.25})`;
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(x, y, p.radius + pointerProx * 0.4, 0, Math.PI * 2);
        ctx.fillStyle = p.isPulse
          ? `rgba(${PALETTE.white}, ${Math.min(0.96, baseAlpha * 1.12)})`
          : `rgba(${p.color}, ${baseAlpha})`;
        ctx.fill();
      }
    };

    const tick = (now) => {
      if (reducedMotion || document.hidden) {
        rafId = null;
        return;
      }

      const dt = lastFrameTime ? Math.min(48, now - lastFrameTime) : 16;
      lastFrameTime = now;
      const frameScale = Math.min(2.5, dt / 16.67);

      smoothScrollY += (targetScrollY - smoothScrollY) * Math.min(1, 0.1 * frameScale);

      const posEase = 1 - Math.pow(1 - 0.058, frameScale);
      smoothX += (targetX - smoothX) * posEase;
      smoothY += (targetY - smoothY) * posEase;

      const isActivelyMoving =
        pointerInside && !isCoarsePointer && now - lastPointerMoveTime < 950;
      const targetInfluence = isActivelyMoving ? 1 : 0;
      const infRate = isActivelyMoving ? 0.09 : 0.028;
      pointerInfluence +=
        (targetInfluence - pointerInfluence) * (1 - Math.pow(1 - infRate, frameScale));

      drawFrame(now, dt);

      rafId = window.requestAnimationFrame(tick);
    };

    const start = () => {
      if (rafId !== null) return;
      lastFrameTime = 0;
      if (reducedMotion) {
        drawFrame(0, 16);
        return;
      }
      if (!document.hidden) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const listenTarget = fixedLayer ? window : root.parentElement;

    const handlePointerMove = (e) => {
      if (reducedMotion || isCoarsePointer) return;
      const rect = root.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      if (nx < 0 || nx > 1 || ny < 0 || ny > 1) {
        pointerInside = false;
        return;
      }
      targetX = nx;
      targetY = ny;
      pointerInside = true;
      lastPointerMoveTime = performance.now();
    };

    const handlePointerLeave = () => {
      pointerInside = false;
    };

    const handleScroll = () => {
      targetScrollY = window.scrollY || 0;
    };

    const handleVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    const handleMotionChange = (e) => {
      reducedMotion = Boolean(e.matches);
      stop();
      start();
    };

    buildNetwork();
    start();

    if (listenTarget) {
      listenTarget.addEventListener('pointermove', handlePointerMove, { passive: true });
      listenTarget.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    }
    window.addEventListener('scroll', handleScroll, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);
    if (motionQuery && typeof motionQuery.addEventListener === 'function') {
      motionQuery.addEventListener('change', handleMotionChange);
    }

    let resizeObserver = null;
    if (typeof ResizeObserver === 'function') {
      resizeObserver = new ResizeObserver(() => {
        buildNetwork();
        if (reducedMotion) drawFrame(0, 16);
      });
      resizeObserver.observe(root);
    }

    return () => {
      stop();
      if (listenTarget) {
        listenTarget.removeEventListener('pointermove', handlePointerMove);
        listenTarget.removeEventListener('pointerleave', handlePointerLeave);
      }
      window.removeEventListener('scroll', handleScroll);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (motionQuery && typeof motionQuery.removeEventListener === 'function') {
        motionQuery.removeEventListener('change', handleMotionChange);
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
    };
  }, [variant, fixedLayer]);

  const positionClass = fixedLayer ? 'fixed inset-0 z-0' : 'absolute inset-0';

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      data-testid={`datara-data-flow-${variant}`}
      className={`pointer-events-none ${positionClass} overflow-hidden ${className}`}
    >
      {/* Subtle architectural coordinate lattice */}
      <div className="datara-fluid-grid-overlay absolute inset-0 opacity-50" />

      {/* Continuous Living Data Network Canvas */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
    </div>
  );
}
