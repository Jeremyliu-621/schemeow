'use client';

// Small ASCII vignettes for the "How it works" steps, in the hero's language:
//   find   - broken schema text, red and glitching
//   fix    - a seam sweeps across; behind it the text is the fixed schema, in green
//   watch  - fixed schema, steady; now and then a stretch turns amber where a tool drifts
//            from its vendor's API, then settles again

import { useEffect, useRef } from 'react';
import { BAD, GOOD, GLITCH, BAD_RGB, GOOD_RGB, DRIFT_RGB, hash } from '@/lib/schemaText';

export type TileMode = 'find' | 'fix' | 'watch';

export default function AsciiTile({ mode, className = '' }: { mode: TileMode; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let last = 0;
    let visible = true;
    let W = 0;
    let H = 0;
    const CW = 7.6;
    const CH = 15;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width;
      H = r.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const mono = getComputedStyle(document.body).getPropertyValue('--font-geist-mono').trim();
      ctx.font = `11.5px ${mono || 'ui-monospace'}, monospace`;
      ctx.textBaseline = 'middle';
    };

    const draw = (ms: number) => {
      const t = ms / 1000;
      ctx.clearRect(0, 0, W, H);
      const cols = Math.ceil(W / CW);
      const rows = Math.floor(H / CH);
      // the fix seam sweeps across every 7 seconds, pausing at the end
      const sweep = ((t % 7) / 5.5) * (cols + 6) - 3;
      for (let r = 0; r < rows; r++) {
        const speed = 1.6 + hash(r, 1) * 1.2;
        const seed = Math.floor(hash(r, 2) * 400);
        const edge = Math.min(1, (r + 0.5) / 1.5, (rows - r - 0.5) / 1.5); // fade top and bottom rows
        for (let c = 0; c < cols; c++) {
          const side = Math.min(1, (c + 0.5) / 4, (cols - c - 0.5) / 4); // fade left and right edges
          const off = Math.floor(c - t * speed) + seed;
          let good = mode !== 'find';
          if (mode === 'fix') good = c + (hash(r, 7) - 0.5) * 3 < sweep;
          const src = good ? GOOD : BAD;
          let ch = src[((off % src.length) + src.length) % src.length];
          let rgb = good ? GOOD_RGB : BAD_RGB;
          let a = good ? 0.8 : 0.85;
          if (!good && hash(c + Math.floor(t * 2.5), r) < 0.2) ch = GLITCH[Math.floor(hash(c, r + Math.floor(t * 2)) * GLITCH.length)];
          if (mode === 'fix' && Math.abs(c - sweep) < 1.2) {
            rgb = [12, 10, 9];
            a = 1;
          }
          if (mode === 'watch') {
            // one drifting stretch at a time, on a different row each cycle
            const cyc = Math.floor(t / 3.5);
            const dr = Math.floor(hash(cyc, 4) * rows);
            const dc = Math.floor(hash(cyc, 5) * (cols - 14));
            const phase = (t % 3.5) / 3.5;
            if (r === dr && c >= dc && c < dc + 12 && phase > 0.15 && phase < 0.8) {
              rgb = DRIFT_RGB;
              a = 1;
            }
          }
          if (ch === ' ') continue;
          const jitter = good ? 0 : (hash(c, r + Math.floor(t * 3)) - 0.5) * 2.5;
          ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${(a * edge * side).toFixed(3)})`;
          ctx.fillText(ch, c * CW, r * CH + CH / 2 + (H - rows * CH) / 2 + jitter);
        }
      }
    };

    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || ms - last < 1000 / 24) return;
      last = ms;
      draw(ms);
    };

    resize();
    const ro = new ResizeObserver(() => (resize(), still && draw(3000)));
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(canvas);
    if (still) draw(3000);
    else raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [mode]);

  return <canvas ref={ref} aria-hidden className={`pointer-events-none block ${className}`} />;
}
