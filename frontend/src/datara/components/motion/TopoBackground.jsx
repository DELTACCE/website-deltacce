import React, { useEffect, useRef } from 'react';

const TONES = {
  // Daylight map: ink contour lines, teal index lines
  paper: { line: 'rgba(23,12,43,0.17)', idx: 'rgba(8,122,147,0.55)' },
  // Night station: pale lines, lime index lines
  ink: { line: 'rgba(255,255,255,0.1)', idx: 'rgba(164,226,43,0.5)' },
};

const DEFAULTS = {
  cell: 16,
  levels: 22,
  step: 0.11,
  px: 0.8,
  py: 0.62,
  ph: 1.15,
  pr: 0.07,
};

/**
 * TopoBackground - the live contour map.
 *
 * A marching-squares field of drifting hills drawn on a canvas. The pointer
 * raises a soft hill under the cursor. Honors prefers-reduced-motion by
 * rendering a single static frame, pauses when off-screen, and fails safe when
 * a 2D context is unavailable.
 */
export default function TopoBackground({
  tone = 'ink',
  fixedLayer = false,
  className = '',
  testId = 'datara-topo-background',
  options,
}) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    // jsdom has no 2D context and logs "Not implemented" - skip it unless the
    // test suite installed a mock, then fail safe when the context is missing.
    const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);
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
    }
    if (!ctx || typeof ctx.clearRect !== 'function') return undefined;

    const o = { ...DEFAULTS, ...(options || {}), ...(TONES[tone] || TONES.ink) };
    const reduce =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let W = 0;
    let H = 0;
    let cell = o.cell;
    let cols = 0;
    let rows = 0;
    let field = new Float32Array(0);
    let visible = true;
    let raf = 0;
    let last = 0;
    let px = -9999;
    let py = -9999;
    let tx = -9999;
    let ty = -9999;
    let amp = 0;
    let tamp = 0;
    const t0 = Math.random() * 100;

    function size() {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width;
      H = r.height;
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cell = W < 700 ? o.cell * 1.35 : o.cell;
      cols = Math.ceil(W / cell) + 1;
      rows = Math.ceil(H / cell) + 1;
      field = new Float32Array((cols + 1) * (rows + 1));
    }

    function f(x, y, t) {
      const u = x / W;
      const v = y / H;
      let n =
        0.55 * Math.sin(u * 5.2 + t * 0.35) * Math.cos(v * 4.1 - t * 0.28) +
        0.32 * Math.sin(u * 9.3 - v * 7.1 + t * 0.22) +
        0.18 * Math.cos(u * 15 + v * 11 - t * 0.3);
      const dx = u - o.px;
      const dy = (v - o.py) * (H / W);
      n += o.ph * Math.exp(-(dx * dx + dy * dy) / o.pr);
      if (amp > 0.01) {
        const ex = x - px;
        const ey = y - py;
        n += amp * 0.95 * Math.exp(-(ex * ex + ey * ey) / (2 * 130 * 130));
      }
      return n;
    }

    function draw(ts) {
      const t = reduce ? t0 : t0 + ts / 1000;
      amp += (tamp - amp) * 0.08;
      px += (tx - px) * 0.25;
      py += (ty - py) * 0.25;
      ctx.clearRect(0, 0, W, H);
      if (!W || !H) return;
      const stride = cols + 1;
      for (let j = 0; j <= rows; j += 1) {
        for (let i = 0; i <= cols; i += 1) field[j * stride + i] = f(i * cell, j * cell, t);
      }
      for (let li = 0; li < o.levels; li += 1) {
        const L = -0.9 + li * o.step;
        const isIndex = li % 4 === 0;
        ctx.beginPath();
        for (let j = 0; j < rows; j += 1) {
          for (let i = 0; i < cols; i += 1) {
            const a = field[j * stride + i];
            const b = field[j * stride + i + 1];
            const c = field[(j + 1) * stride + i + 1];
            const d = field[(j + 1) * stride + i];
            const k = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (c > L ? 2 : 0) | (d > L ? 1 : 0);
            if (k === 0 || k === 15) continue;
            const x0 = i * cell;
            const y0 = j * cell;
            const T = [x0 + (cell * (L - a)) / (b - a), y0];
            const R = [x0 + cell, y0 + (cell * (L - b)) / (c - b)];
            const B = [x0 + (cell * (L - d)) / (c - d), y0 + cell];
            const Lf = [x0, y0 + (cell * (L - a)) / (d - a)];
            let segs;
            switch (k) {
              case 1: case 14: segs = [[Lf, B]]; break;
              case 2: case 13: segs = [[B, R]]; break;
              case 3: case 12: segs = [[Lf, R]]; break;
              case 4: case 11: segs = [[T, R]]; break;
              case 5: segs = [[Lf, T], [B, R]]; break;
              case 6: case 9: segs = [[T, B]]; break;
              case 7: case 8: segs = [[Lf, T]]; break;
              case 10: segs = [[Lf, B], [T, R]]; break;
              default: segs = [];
            }
            for (let q = 0; q < segs.length; q += 1) {
              ctx.moveTo(segs[q][0][0], segs[q][0][1]);
              ctx.lineTo(segs[q][1][0], segs[q][1][1]);
            }
          }
        }
        ctx.strokeStyle = isIndex ? o.idx : o.line;
        ctx.lineWidth = isIndex ? 1.7 : 1;
        ctx.stroke();
      }
    }

    function loop(ts) {
      if (visible && ts - last > 1000 / 30) {
        last = ts;
        draw(ts);
      }
      raf = window.requestAnimationFrame(loop);
    }

    function onMove(e) {
      const r = canvas.getBoundingClientRect();
      tx = e.clientX - r.left;
      ty = e.clientY - r.top;
      if (px < -999) {
        px = tx;
        py = ty;
      }
      tamp = 1;
    }
    function onLeave() {
      tamp = 0;
    }
    function onResize() {
      size();
      draw(performance.now());
    }

    size();
    draw(0);
    window.addEventListener('resize', onResize);

    let io = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
      });
      io.observe(canvas);
    }

    if (!reduce) {
      window.addEventListener('pointermove', onMove, { passive: true });
      document.documentElement.addEventListener('pointerleave', onLeave);
      raf = window.requestAnimationFrame(loop);
    }

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      if (io) io.disconnect();
      if (raf) window.cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tone]);

  return (
    <div
      ref={wrapRef}
      data-testid={testId}
      aria-hidden="true"
      className={`pointer-events-none ${fixedLayer ? 'fixed' : 'absolute'} inset-0 z-0 overflow-hidden ${className}`}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
