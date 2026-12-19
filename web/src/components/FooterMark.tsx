'use client';

// The footer wordmark, kept quiet: "schemeow" and the logo cat, drawn in the fixed schema text,
// one soft ink tone, inside a field of halftone dots. Near the cursor the text and dots turn
// green and the dots swell, then settle back.

import { useEffect, useRef } from 'react';
import { GOOD, GOOD_RGB } from '@/lib/schemaText';
import { CAT, CAT_FONT } from '@/components/CatMark';

const INK = [58, 54, 51];
const DOT = [168, 162, 158];

export default function FooterMark({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let last = 0;
    let visible = false;
    let W = 0, H = 0, CW = 6, CH = 9, cols = 0, rows = 0;
    let mask = new Float32Array(0);
    let halo = new Float32Array(0);
    let glow = new Float32Array(0);
    let font = '';
    let catText = { x: 0, top: 0, lh: 0, font: '' };
    const ptr = { x: -1e4, y: -1e4, at: -1e9 };

    const build = () => {
      const rect = canvas.getBoundingClientRect();
      W = rect.width;
      H = rect.height;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      CW = W < 700 ? 3.6 : 6;
      CH = W < 700 ? 5.4 : 9;
      cols = Math.ceil(W / CW);
      rows = Math.ceil(H / CH);
      const css = getComputedStyle(document.body);
      const sans = css.getPropertyValue('--font-geist-sans').trim() || 'system-ui';
      font = `${(CH * 0.95).toFixed(1)}px ${css.getPropertyValue('--font-geist-mono').trim() || 'ui-monospace'}, monospace`;

      const shape = document.createElement('canvas');
      shape.width = Math.ceil(W);
      shape.height = Math.ceil(H);
      const o = shape.getContext('2d')!;
      const word = 'schemeow';
      let fs = H * 0.9;
      const measure = () => {
        o.font = `800 ${fs}px ${sans}`;
        o.letterSpacing = `${fs * 0.01}px`;
        return o.measureText(word).width;
      };
      let tw = measure();
      // the cat: the logo kaomoji, drawn large and thickened so its strokes hold schema text
      const catW = (f: number) => {
        o.font = `400 ${f * 0.2}px ${CAT_FONT}`;
        o.letterSpacing = '0px';
        return Math.max(...CAT.map((l) => o.measureText(l).width));
      };
      const total = (f: number, w: number) => w + f * 0.25 + catW(f);
      fs *= Math.min(1, (W * 0.92) / total(fs, tw));
      tw = measure();
      const x0 = (W - total(fs, tw)) / 2;
      const base = H * 0.5 + fs * 0.33;
      o.fillStyle = '#000';
      measure();
      o.textBaseline = 'alphabetic';
      o.fillText(word, x0, base);
      const a = o.getImageData(0, 0, shape.width, shape.height).data;
      const cf = fs * 0.2;
      o.font = `400 ${cf}px ${CAT_FONT}`;
      o.letterSpacing = '0px';
      o.strokeStyle = '#000';
      o.lineWidth = Math.max(CH * 1.1, cf * 0.09);
      o.lineJoin = 'round';
      o.textBaseline = 'middle';
      const lh = cf * 1.12;
      const cx = x0 + tw + fs * 0.25;
      const top = H * 0.5 - (lh * CAT.length) / 2 + lh / 2;
      CAT.forEach((l, k) => {
        o.fillText(l, cx, top + k * lh);
        o.strokeText(l, cx, top + k * lh);
      });
      catText = { x: cx, top, lh, font: `400 ${cf}px ${CAT_FONT}` };
      const blur = document.createElement('canvas');
      blur.width = shape.width;
      blur.height = shape.height;
      const b = blur.getContext('2d')!;
      b.filter = `blur(${Math.max(8, fs * 0.12)}px)`;
      b.drawImage(shape, 0, 0);
      const hb = b.getImageData(0, 0, blur.width, blur.height).data;

      mask = new Float32Array(cols * rows);
      halo = new Float32Array(cols * rows);
      glow = new Float32Array(cols * rows);
      for (let rr = 0; rr < rows; rr++)
        for (let c = 0; c < cols; c++) {
          const px = Math.min(shape.width - 1, Math.floor(c * CW + CW / 2));
          const py = Math.min(shape.height - 1, Math.floor(rr * CH + CH / 2));
          const k = (py * shape.width + px) * 4 + 3;
          mask[rr * cols + c] = a[k] / 255;
          halo[rr * cols + c] = hb[k] / 255;
        }
    };

    const mix = (base: number[], k: number) => [0, 1, 2].map((j) => Math.round(base[j] + (GOOD_RGB[j] - base[j]) * k));

    const draw = (now: number) => {
      const t = now / 1000;
      ctx.clearRect(0, 0, W, H);
      ctx.font = font;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      const R = Math.max(70, H * 0.22);

      for (let rr = 0; rr < rows; rr++) {
        const y = rr * CH + CH / 2;
        const fadeY = 0.3 + 0.7 * (rr / rows);
        for (let c = 0; c < cols; c++) {
          const i = rr * cols + c;
          const x = c * CW + CW / 2;
          let g = glow[i] * 0.93;
          if (!still) {
            const d = Math.hypot(x - ptr.x, y - ptr.y);
            if (d < R) g = Math.max(g, 1 - (d / R) ** 2);
          }
          glow[i] = g;

          if (mask[i] > 0.5) {
            const ch = GOOD[(c + rr * 23) % GOOD.length];
            const rgb = mix(INK, g);
            ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${(0.09 + g * 0.06).toFixed(3)})`;
            ctx.fillRect(c * CW, rr * CH, CW + 0.5, CH + 0.5);
            ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${(0.78 + g * 0.2).toFixed(3)})`;
            ctx.fillText(ch === ' ' ? '·' : ch, x, y);
          } else {
            const hv = halo[i];
            const breathe = still ? 0 : 0.06 * Math.sin(t * 0.8 - x * 0.004);
            const alpha = (0.07 + hv * 0.5 + breathe * hv) * fadeY + g * 0.4;
            if (alpha < 0.05) continue;
            const rgb = mix(DOT, g);
            ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${Math.min(0.75, alpha).toFixed(3)})`;
            const sz = 0.9 + hv * 1.5 + g * 1.6;
            ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
          }
        }
      }
      // the logo cat itself, crisp, on top of its halo
      ctx.font = catText.font;
      ctx.textAlign = 'left';
      ctx.fillStyle = `rgba(${INK[0]},${INK[1]},${INK[2]},0.92)`;
      CAT.forEach((l, k) => ctx.fillText(l, catText.x, catText.top + k * catText.lh));
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || now - last < 1000 / 30) return;
      last = now;
      draw(now);
    };
    const move = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      ptr.x = e.clientX - r.left;
      ptr.y = e.clientY - r.top;
      ptr.at = performance.now();
    };
    const leave = () => {
      ptr.x = ptr.y = -1e4;
      ptr.at = -1e9;
    };

    build();
    const ro = new ResizeObserver(() => (build(), draw(performance.now())));
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(canvas);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerleave', leave);
    if (still) draw(0);
    else raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerleave', leave);
    };
  }, []);

  return <canvas ref={ref} role="img" aria-label="schemeow, with a cat, written in schema text" className={`block touch-none ${className}`} />;
}
