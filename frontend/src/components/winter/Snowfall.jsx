import React, { useEffect, useRef } from 'react';

const STEP = 4;
const MAX_SNOW_PIXELS = 1920 * 1080;
const random = (min, max) => min + Math.random() * (max - min);

function makeFlake(width, height) {
  const radius = random(1, 3.4);
  return {
    x: random(0, width), y: random(0, height), radius,
    speed: 28 + radius * 14,
    phase: random(0, Math.PI * 2),
    vx: 0, vy: 0, crystal: Math.random() < .065,
  };
}

function drawFlake(ctx, flake) {
  const { x, y, radius } = flake;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  if (flake.crystal) {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const angle = flake.phase + i * Math.PI / 3;
      const dx = Math.cos(angle) * (radius + 3);
      const dy = Math.sin(angle) * (radius + 3);
      ctx.moveTo(x - dx, y - dy);
      ctx.lineTo(x + dx, y + dy);
    }
    ctx.stroke();
  }
}

// Each ledge owns a short height field, so a brushed patch refills locally.
function measure(element, previous) {
  const rect = element.getBoundingClientRect();
  if (!rect.width || rect.top < 0 || rect.top > window.innerHeight + 12) return null;
  const inset = Math.min(Number(element.dataset.snow), rect.width * .22);
  const width = rect.width - 2 * inset;
  const count = Math.floor(width / STEP) + 1;
  const ledge = previous?.depth.length === count ? previous : {
    limit: Array.from({ length: count }, (_, i) => 7.8 + 2.2 * Math.sin(i * .21) + 1.4 * Math.cos(i * .53)),
    lip: Array.from({ length: count }, (_, i) => 1.8 + 3.7 * Math.max(0, Math.cos(i * .38) + .45 * Math.sin(i * .91))),
    depth: Array.from({ length: count }, (_, i) => 3.5 + Math.sin(i * .42) + random(0, 1.5)),
  };
  ledge.x = rect.left + inset;
  ledge.y = rect.top;
  ledge.width = width;
  ledge.height = rect.height;
  return ledge;
}

function drawCap(ctx, ledge, dt) {
  const { depth, x, y } = ledge;
  ctx.beginPath();
  ctx.moveTo(x, y + 1);
  for (let i = 0; i < depth.length; i++) {
    depth[i] = Math.min(ledge.limit[i], depth[i] + dt * .85);
    const taper = Math.min(1, i / 3, (depth.length - 1 - i) / 3);
    const height = depth[i] * taper;
    ctx.quadraticCurveTo(x + (i - .5) * STEP, y - height, x + i * STEP, y - height);
  }
  for (let i = depth.length - 1; i >= 0; i--) {
    ctx.lineTo(x + i * STEP, y + Math.min(depth[i], ledge.lip[i]));
  }
  ctx.closePath();
  ctx.fillStyle = '#fcfeff';
  ctx.strokeStyle = '#98bcd276';
  ctx.lineWidth = 1;
  ctx.fill();
  ctx.stroke();
}

export default function Snowfall({ intro }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let width, height, frame, scale, last = 0;
    const flakes = [];
    let mobile = false;
    let dirty = true;
    let surfaces;
    let header;
    let wasIntro = true;
    let settleUntil = 0;
    const deposits = new WeakMap();
    let ledges = [];

    const powder = [];
    let cursor = null;

    // Layout reads are needed when the page moves or changes, not on every
    // frame of snowfall. Allow time for newly mounted controls to slide in.
    function invalidate() {
      dirty = true;
    }
    function layoutChanged() {
      invalidate();
      settleUntil = performance.now() + 800;
    }
    function refreshSurfaces() {
      header = document.querySelector('header');
      // A desktop dropdown covers just one corner. Its opaque surface masks
      // snow below it naturally, so leave the other ledges undisturbed.
      const menuOpen = Boolean(header?.querySelector('#mobile-navigation'));
      surfaces = (menuOpen ? header : document).querySelectorAll('[data-snow]');
      layoutChanged();
    }
    function measureLedges() {
      const bottom = header?.getBoundingClientRect().bottom || 0;
      ledges = [];
      for (const element of surfaces) {
        const ledge = measure(element, deposits.get(element));
        if (!ledge || (ledge.y < bottom && !header?.contains(element))) continue;
        deposits.set(element, ledge);
        ledges.push(ledge);
      }
      dirty = false;
    }

    function resize() {
      // The large viewport stays stable while mobile browser chrome collapses.
      const nextWidth = canvas.clientWidth || window.innerWidth;
      const nextHeight = canvas.clientHeight || window.innerHeight;
      invalidate();
      mobile = nextWidth < 768 || window.matchMedia('(pointer: coarse)').matches;
      // Keep physics in CSS pixels, independently of monitor resolution or zoom.
      const nextScale = Math.min(
        window.devicePixelRatio || 1,
        mobile ? 1.15 : 1.25,
        Math.sqrt(MAX_SNOW_PIXELS / (nextWidth * nextHeight))
      );
      if (width === nextWidth && height === nextHeight && scale === nextScale) return;
      width = nextWidth;
      height = nextHeight;
      scale = nextScale;
      canvas.width = Math.ceil(width * scale);
      canvas.height = Math.ceil(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const count = mobile
        ? Math.min(78, Math.max(42, Math.round(width * height / 6500)))
        : Math.min(180, Math.round(width * height / 6700));
      // Keep existing flakes in flight on small resizes instead of restarting.
      flakes.length = Math.min(flakes.length, count);
      for (const f of flakes) {
        if (f.x > width || f.y > height) Object.assign(f, makeFlake(width, height));
      }
      while (flakes.length < count) flakes.push(makeFlake(width, height));
    }

    function brush(event) {
      if (motion.matches) return;
      const overMenu = event.target.closest?.('#more-menu');
      if (overMenu) return;
      const x = event.clientX;
      const y = event.clientY;
      const recent = cursor && performance.now() - cursor.time < 100;
      const dx = recent ? Math.max(-25, Math.min(25, x - cursor.x)) : 0;
      cursor = { x, y, dx, time: performance.now() };
      for (const ledge of ledges) {
        if (y < ledge.y - 22 || y > ledge.y + ledge.height) continue;
        const center = (x - ledge.x) / STEP;
        const radius = 10;
        if (center < -radius || center > ledge.depth.length + radius) continue;
        for (let i = Math.max(0, Math.ceil(center - radius)); i <= Math.min(ledge.depth.length - 1, center + radius); i++) {
          const force = Math.max(0, 1 - Math.abs(i - center) / radius);
          const removed = ledge.depth[i] * force;
          ledge.depth[i] -= removed;
          if (removed > .75 && powder.length < (mobile ? 36 : 64)) {
            powder.push({
              x: ledge.x + i * STEP, y: ledge.y - 3, radius: random(1, 3),
              vx: dx * 4 + random(-50, 50), vy: random(-105, -35), life: .65,
            });
          }
        }
      }
    }

    function animate(now) {
      const dt = Math.min((now - last) / 1000, .1);
      last = now;
      const intro = canvas.hasAttribute('data-intro');
      if (!intro && (wasIntro || dirty || now < settleUntil)) measureLedges();
      wasIntro = intro;
      ctx.clearRect(0, 0, width, height);
      const damping = Math.exp(-dt * 4);
      const activePointer = cursor && now - cursor.time < 220;

      ctx.fillStyle = 'rgba(255,255,255,.86)';
      ctx.strokeStyle = 'rgba(242,251,255,.94)';
      ctx.lineWidth = 1.3;
      for (const f of flakes) {
        const prev = f.y;
        if (activePointer) {
          const dx = f.x - cursor.x;
          const dy = f.y - cursor.y;
          const distanceSq = dx * dx + dy * dy;
          if (distanceSq < 90 * 90) {
            const force = 1 - Math.sqrt(distanceSq) / 90;
            f.vx += (dx + cursor.dx * 3) * force * dt * 20;
            f.vy += dy * force * dt * 15;
          }
        }
        f.vx *= damping;
        f.vy *= damping;
        f.phase += dt * .83;
        f.x += dt * (f.vx + 8 + 19 * Math.sin(f.phase));
        f.y += dt * (f.vy + f.speed);
        if (f.x > width + 6) f.x = -6;
        if (f.x < -6) f.x = width + 6;
        for (const ledge of ledges) {
          if (prev >= ledge.y || f.y < ledge.y - 12) continue;
          const i = Math.floor((f.x - ledge.x) / STEP);
          if (i < 0 || i >= ledge.depth.length) continue;
          const surface = ledge.y - ledge.depth[i];
          if (prev < surface && f.y >= surface) {
            // Only some flakes settle. Recycling every collision at the top
            // traps the entire snowfall above a wide navigation bar.
            if (Math.random() < .2 && ledge.depth[i] < 8) {
              ledge.depth[i] += .9;
              f.y = height + 10;
            }
            break;
          }
        }
        if (f.y > height + 6) {
          f.y = -random(6, 32);
          f.x = Math.random() * width;
        }
        ctx.globalAlpha = Math.min(1, f.radius * .32);
        drawFlake(ctx, f);
      }
      ctx.globalAlpha = 1;
      for (const ledge of ledges) drawCap(ctx, ledge, dt);
      ctx.fillStyle = '#fff';
      for (let i = powder.length - 1; i >= 0; i--) {
        const p = powder[i];
        p.life -= dt;
        if (p.life <= 0) {
          powder.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.vy += 330 * dt;
        p.y += p.vy * dt;
        ctx.globalAlpha = Math.min(1, p.life * 3);
        drawFlake(ctx, p);
      }
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(animate);
    }

    function syncMotion() {
      cancelAnimationFrame(frame);
      ctx.clearRect(0, 0, width, height);
      if (!motion.matches && !document.hidden) frame = requestAnimationFrame(animate);
    }
    refreshSurfaces();
    const observer = new MutationObserver(refreshSurfaces);
    observer.observe(document.body, { childList: true, subtree: true });
    const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(invalidate) : null;
    for (const node of document.querySelectorAll('main, header')) sizes?.observe(node);
    resize();
    syncMotion();
    window.addEventListener('scroll', layoutChanged, { passive: true });
    document.addEventListener('transitionend', invalidate);
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', brush, { passive: true });
    window.addEventListener('pointerdown', brush, { passive: true });
    document.addEventListener('visibilitychange', syncMotion);
    motion.addEventListener('change', syncMotion);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      sizes?.disconnect();
      window.removeEventListener('scroll', layoutChanged);
      document.removeEventListener('transitionend', invalidate);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', brush);
      window.removeEventListener('pointerdown', brush);
      document.removeEventListener('visibilitychange', syncMotion);
      motion.removeEventListener('change', syncMotion);
    };
  }, []);

  return <canvas ref={canvasRef} data-intro={intro || undefined} aria-hidden="true"
    style={{ height: '100lvh' }}
    className={`fixed top-0 left-0 w-full h-full pointer-events-none ${intro ? 'z-[101]' : 'z-30'}`} />;
}
