'use client';

// Hero background. Schema text pours in from the left edge as the catalog ships it: broken
// (top-level anyOf, a lookahead regex, a dotted name, a number past 2^53), in tangled red streams
// that glitch. The streams funnel into the headline in the middle, which stands for the fixer,
// and leave on the right as the fixed schemas: straight, evenly spaced green lines.
// All text is the real before/after from src/heal.mjs.

import { useEffect, useRef } from 'react';

const BAD =
  '{"type":"object","anyOf":[{"required":["file"]},{"required":["rawContent"]}],"name":"BEATRA_MCP_BEATRA.ASSETS.UPLOAD","pattern":"^(?!\\.{1,2}$)[A-Za-z0-9._:-]+$","maximum":18446744073709551615,"properties":{"$schema":"http://json-schema.org/draft-07/schema#","id":{"$ref":"#/$defs/Missing"}}}  ';
const GOOD =
  '{"type":"object","required":["employeeId","category","fileName"],"name":"BEATRA_MCP_BEATRA_ASSETS_UPLOAD","pattern":"^(?:[A-Za-z0-9_:-][A-Za-z0-9._:-]*)$","maximum":9007199254740991,"properties":{"id":{"type":"string","minLength":1}}}  ';
const GLITCH = '#%&@*/\\|<>?!~^=+;:';

const BAD_RGB = [205, 86, 72];
const GOOD_RGB = [46, 120, 70];

// Where the tangled streams sit at the left edge (fraction of height from the middle).
const STREAMS = [-0.44, -0.3, -0.17, -0.05, 0.08, 0.2, 0.33, 0.45];

const hash = (a: number, b: number) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export default function AsciiFlow({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let visible = true;
    let last = 0;
    let W = 0;
    let H = 0;
    const CW = 8.4;
    const CH = 16;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width;
      H = r.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const mono = getComputedStyle(document.body).getPropertyValue('--font-geist-mono').trim();
      ctx.font = `12.5px ${mono || 'ui-monospace'}, monospace`;
      ctx.textBaseline = 'middle';
    };

    const draw = (ms: number) => {
      const t = ms / 1000;
      ctx.clearRect(0, 0, W, H);
      const cols = Math.ceil(W / CW);
      const rows = Math.ceil(H / CH);
      const mid = cols / 2;
      for (let r = 0; r < rows; r++) {
        const v = (r + 0.5) / rows - 0.5; // -0.5 .. 0.5
        const speed = 7 + hash(r, 1) * 3;
        const seed = Math.floor(hash(r, 2) * 400);
        for (let c = 0; c < cols; c++) {
          const u = (c + 0.5) / cols; // 0 .. 1
          let inten = 0;
          let good = false;
          if (u < 0.5) {
            // tangled ribbons that arc and drift, converging on the middle
            const f = Math.pow((0.5 - u) / 0.5, 1.15); // 1 at the edge, 0 in the middle
            for (let k = 0; k < STREAMS.length; k++) {
              const sweep = Math.sin(u * 5.5 + k * 2.1 + t * 0.35) * 0.12 * f; // big slow arcs
              const shiver = Math.sin(u * 23 + k * 4.3 + t * 1.6) * 0.012 * f; // small fast wobble
              const y = STREAMS[k] * f + sweep + shiver;
              const th = (0.008 + 0.045 * f) * (0.6 + 0.8 * hash(k, 9)); // some fat, some thin
              const d = (v - y) / th;
              inten = Math.max(inten, Math.exp(-d * d) * (0.7 + 0.3 * hash(k, 3)));
            }
          } else {
            // orderly lanes: evenly spaced, fanning out, riding one gentle wave
            good = true;
            const g = Math.pow((u - 0.5) / 0.5, 0.75);
            // shift whole lanes by whole rows, in steps a few columns wide, so text stays readable
            const step = Math.floor(c / 6) * 6;
            const us = (step + 0.5) / cols;
            const shift = Math.round(Math.sin(us * 4.2 - t * 0.45) * 0.07 * g * rows);
            const rr = r - shift;
            const vv = v - shift / rows;
            if (rr % 2 === 0 && Math.abs(vv) < 0.47 * g) inten = 0.95;
          }
          if (inten < 0.12) continue;

          // keep the headline readable
          const cx = (c - mid) / Math.max(cols * 0.3, 360 / CW);
          const cy = v / 0.36;
          const e = cx * cx + cy * cy;
          const clear = e < 1 ? 0 : Math.min(1, (e - 1) / 0.6); // nothing inside the oval, fade in just outside it
          const alpha = Math.min(1, inten * clear * (good ? 0.85 : 0.95));
          if (alpha < 0.05) continue;

          const off = Math.floor(c - t * speed) + seed;
          const src = good ? GOOD : BAD;
          let ch = src[((off % src.length) + src.length) % src.length];
          if (!good && hash(c + Math.floor(t * 7), r) < 0.22) ch = GLITCH[Math.floor(hash(c, r + Math.floor(t * 5)) * GLITCH.length)];
          if (ch === ' ') continue;
          const rgb = good ? GOOD_RGB : BAD_RGB;
          const jitter = good ? 0 : (hash(c, r + Math.floor(t * 9)) - 0.5) * 3;
          ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha.toFixed(3)})`;
          ctx.fillText(ch, c * CW, r * CH + CH / 2 + jitter);
        }
      }
    };

    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || ms - last < 1000 / 30) return;
      last = ms;
      draw(ms);
    };

    resize();
    const ro = new ResizeObserver(() => (resize(), still && draw(4000)));
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(canvas);
    if (still) draw(4000);
    else raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return <canvas ref={ref} aria-hidden className={`pointer-events-none ${className}`} />;
}
