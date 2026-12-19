'use client';

// Hero background: two ribbons of schema text flowing left to right. On the left they are the
// broken schemas from the catalog (top-level anyOf, a lookahead regex, a dotted name, a number
// past 2^53), loose and glitching, in coral. Moving right they settle character by character into
// the fixed versions, tight and green. The text is the real before/after from the fixer.

import { useEffect, useRef } from 'react';

const BAD =
  '{"type":"object","anyOf":[{"required":["file"]},{"required":["rawContent"]}],"name":"BEATRA_MCP_BEATRA.ASSETS.UPLOAD","pattern":"^(?!\\.{1,2}$)[A-Za-z0-9._:-]+$","maximum":18446744073709551615,"properties":{"$schema":"http://json-schema.org/draft-07/schema#","id":{"$ref":"#/$defs/Missing"}}}  ';
const GOOD =
  '{"type":"object","required":["employeeId","category","fileName"],"name":"BEATRA_MCP_BEATRA_ASSETS_UPLOAD","pattern":"^(?:[A-Za-z0-9_:-][A-Za-z0-9._:-]*)$","maximum":9007199254740991,"properties":{"id":{"type":"string","minLength":1}}}  ';
const GLITCH = '#%&@*/\\|<>?!~^=+;:';

const BAD_RGB = [214, 104, 92];
const GOOD_RGB = [63, 125, 78];
const MID_RGB = [150, 144, 140];

const hash = (a: number, b: number) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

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
    const CW = 8.4; // cell width
    const CH = 15; // cell height

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width;
      H = r.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const mono = getComputedStyle(document.body).getPropertyValue('--font-geist-mono').trim();
      ctx.font = `12px ${mono || 'ui-monospace'}, monospace`;
      ctx.textBaseline = 'middle';
    };

    const draw = (ms: number) => {
      const t = ms / 1000;
      ctx.clearRect(0, 0, W, H);
      const cols = Math.ceil(W / CW);
      const rows = Math.ceil(H / CH);
      for (let r = 0; r < rows; r++) {
        const v = (r + 0.5) / rows;
        const speed = 5 + hash(r, 1) * 4; // cells per second
        const seed = Math.floor(hash(r, 2) * 400);
        const rowGain = hash(r, 5) < 0.3 ? 0.25 : 1; // some rows faint, for the striped look
        for (let c = 0; c < cols; c++) {
          const u = c / cols;
          // how fixed this column is: 0 on the left, 1 on the right, with a ragged edge
          const s = smooth(0.22, 0.78, u + (hash(r, c >> 2) - 0.5) * 0.12);
          // two ribbons that weave; loose and wide on the left, tight on the right
          const wobble = (1 - s) * Math.sin(t * 1.7 + c * 0.35 + r) * 0.035;
          const y1 = 0.5 + 0.3 * Math.sin(u * 3.1 + t * 0.35) + wobble;
          const y2 = 0.5 - 0.27 * Math.sin(u * 2.6 + t * 0.3 + 0.9) - wobble;
          const th = 0.17 - 0.1 * s;
          const d = Math.min(Math.abs(v - y1), Math.abs(v - y2)) / th;
          const inten = Math.exp(-d * d);
          if (inten < 0.08) continue;
          // the headline sits in the middle: fade the text out there
          const edge = Math.min(1, u / 0.06, (1 - u) / 0.06); // soft fade at both ends
          const clear = edge;
          const alpha = inten * clear * (0.7 + 0.25 * s) * rowGain;
          if (alpha < 0.04) continue;

          const off = Math.floor(c - t * speed) + seed;
          const good = hash(r * 7 + 3, c) < s; // dither from broken to fixed across the seam
          const src = good ? GOOD : BAD;
          let ch = src[((off % src.length) + src.length) % src.length];
          if (!good && hash(c + Math.floor(t * 6), r) < (1 - s) * 0.28) ch = GLITCH[Math.floor(hash(c, r + Math.floor(t * 4)) * GLITCH.length)];
          if (ch === ' ') continue;

          const rgb = s < 0.5 ? mix(BAD_RGB, MID_RGB, s * 2) : mix(MID_RGB, GOOD_RGB, (s - 0.5) * 2);
          const jitter = good ? 0 : (hash(c, r + Math.floor(t * 8)) - 0.5) * 3 * (1 - s);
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
