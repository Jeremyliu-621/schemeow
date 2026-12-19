'use client';

// The footer wordmark: "schemeow" and a cat head, drawn in schema text.
// As shipped the letters are broken schema (red, glitching). Move the cursor across and the
// text under it is fixed (green, the repaired schema), then slowly breaks again. When nobody
// is pointing at it, a fix sweeps across on its own. The cat watches the cursor and blinks.

import { useEffect, useRef } from 'react';
import { BAD, GOOD, GLITCH, BAD_RGB, GOOD_RGB, hash } from '@/lib/schemaText';

let CW = 6;
let CH = 9;
const INK = [12, 10, 9];
const DOT = [150, 144, 138];

export default function FooterMark({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let last = 0;
    let visible = false;
    let W = 0;
    let H = 0;
    let cols = 0;
    let rows = 0;
    let mask = new Float32Array(0); // 1 inside a letter or the cat
    let halo = new Float32Array(0); // blurred mask, for the dots around it
    let heal = new Float32Array(0); // 0 broken .. 1 fixed, per cell
    let cat = { x: 0, y: 0, r: 0 };
    const ptr = { x: -1e4, y: -1e4, at: -1e9, px: -1e4, py: -1e4 };
    let monoFont = '';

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
      monoFont = `${Math.round(CH * 0.92)}px ${css.getPropertyValue('--font-geist-mono').trim() || 'ui-monospace'}, monospace`;

      // draw the shape once, offscreen, then sample it per cell
      const off = document.createElement('canvas');
      off.width = Math.ceil(W);
      off.height = Math.ceil(H);
      const o = off.getContext('2d')!;
      let fs = H * 0.9;
      o.font = `800 ${fs}px ${sans}`;
      const word = 'schemeow';
      let tw = o.measureText(word).width;
      const headR = () => fs * 0.36;
      const total = () => tw + fs * 0.18 + headR() * 2.2;
      const fit = Math.min(1, (W * 0.94) / total());
      fs *= fit;
      o.font = `800 ${fs}px ${sans}`;
      o.letterSpacing = `${fs * 0.01}px`;
      tw = o.measureText(word).width;
      const x0 = (W - total()) / 2;
      const base = H * 0.5 + fs * 0.33;
      o.fillStyle = '#000';
      o.textBaseline = 'alphabetic';
      o.fillText(word, x0, base);
      // the cat head: a round face and two ears, sitting at the end of the word
      const r = headR();
      cat = { x: x0 + tw + fs * 0.18 + r * 1.1, y: base - r * 1.02, r };
      o.beginPath();
      o.ellipse(cat.x, cat.y, r * 1.08, r, 0, 0, Math.PI * 2);
      o.fill();
      for (const s of [-1, 1]) {
        o.beginPath();
        o.moveTo(cat.x + s * r * 0.92, cat.y - r * 0.2);
        o.lineTo(cat.x + s * r * 0.78, cat.y - r * 1.38);
        o.lineTo(cat.x + s * r * 0.18, cat.y - r * 0.86);
        o.closePath();
        o.fill();
      }
      const a = o.getImageData(0, 0, off.width, off.height).data;
      // blurred copy for the halo
      const blur = document.createElement('canvas');
      blur.width = off.width;
      blur.height = off.height;
      const b = blur.getContext('2d')!;
      const shape = document.createElement('canvas');
      shape.width = off.width;
      shape.height = off.height;
      shape.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(a), off.width, off.height), 0, 0);
      b.filter = `blur(${Math.max(10, fs * 0.1)}px)`;
      b.drawImage(shape, 0, 0);
      const hb = b.getImageData(0, 0, blur.width, blur.height).data;

      mask = new Float32Array(cols * rows);
      halo = new Float32Array(cols * rows);
      heal = new Float32Array(cols * rows);
      for (let rr = 0; rr < rows; rr++)
        for (let c = 0; c < cols; c++) {
          const px = Math.min(off.width - 1, Math.floor(c * CW + CW / 2));
          const py = Math.min(off.height - 1, Math.floor(rr * CH + CH / 2));
          const k = (py * off.width + px) * 4 + 3;
          mask[rr * cols + c] = a[k] / 255;
          halo[rr * cols + c] = hb[k] / 255;
        }
    };

    const draw = (now: number) => {
      const t = now / 1000;
      ctx.clearRect(0, 0, W, H);
      ctx.font = monoFont;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      const idle = now - ptr.at > 2500;
      // the automatic fix: a soft vertical band crossing every 7s
      const sweepX = ((t % 7) / 5) * (W + 400) - 200;
      const R = Math.max(90, H * 0.28);

      // eyes look toward the pointer (or drift when idle)
      const lx = idle ? cat.x + Math.sin(t * 0.7) * 60 : ptr.x;
      const ly = idle ? cat.y + Math.cos(t * 0.5) * 20 : ptr.y;
      const ang = Math.atan2(ly - cat.y, lx - cat.x);
      const reach = Math.min(1, Math.hypot(lx - cat.x, ly - cat.y) / 300);
      const blink = (t % 4.3) < 0.14;
      const eyes = [-1, 1].map((s) => ({ x: cat.x + s * cat.r * 0.4, y: cat.y - cat.r * 0.04 }));
      const er = cat.r * 0.24;
      const pr = cat.r * 0.13;
      const po = { x: Math.cos(ang) * er * 0.5 * reach, y: Math.sin(ang) * er * 0.5 * reach };

      for (let rr = 0; rr < rows; rr++) {
        const y = rr * CH + CH / 2;
        for (let c = 0; c < cols; c++) {
          const i = rr * cols + c;
          const x = c * CW + CW / 2;
          // heal: pointer brush, idle sweep, slow decay back to broken
          let h = heal[i] * (still ? 1 : 0.986);
          if (!still) {
            const d = Math.hypot(x - ptr.x, y - ptr.y);
            if (d < R) h = Math.max(h, 1 - (d / R) ** 2);
            if (idle) {
              const dx = Math.abs(x - sweepX + (hash(rr, 3) - 0.5) * 60);
              if (dx < 70) h = Math.max(h, 1 - dx / 70);
            }
          } else h = c / cols > 0.5 ? 1 : 0;
          heal[i] = h;

          const m = mask[i];
          if (m > 0.5) {
            // inside the cat's eyes: open eye is empty with a pupil; a blink is a line
            let eye = false;
            for (const e of eyes) {
              const dx = (x - e.x) / er;
              const dy = (y - e.y) / er;
              if (dx * dx + dy * dy < 1) {
                eye = true;
              }
            }
            if (eye) continue;
            const good = h > 0.5;
            const src = good ? GOOD : BAD;
            const drift = Math.floor(t * (good ? 1.6 : 2.4));
            let ch = src[(c + rr * 17 + drift) % src.length];
            let rgb = good ? GOOD_RGB : BAD_RGB;
            let alpha = 0.95;
            let jy = 0;
            if (!good) {
              if (hash(c + Math.floor(t * 3), rr) < 0.24) ch = GLITCH[Math.floor(hash(c, rr + Math.floor(t * 2.5)) * GLITCH.length)];
              jy = (hash(c, rr + Math.floor(t * 4)) - 0.5) * 2.2;
            }
            if (h > 0.35 && h < 0.65) {
              rgb = INK;
              alpha = 0.85;
            }
            if (ch === ' ') ch = good ? '·' : ':';
            // a faint fill gives the letters a body, so the word reads from a distance
            const tint = good ? GOOD_RGB : BAD_RGB;
            ctx.fillStyle = `rgba(${tint[0]},${tint[1]},${tint[2]},${good ? 0.13 : 0.11})`;
            ctx.fillRect(c * CW, rr * CH, CW, CH);
            ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
            ctx.fillText(ch, x, y + jy);
          } else {
            // halftone halo around the shape, fading out toward the top
            const hv = halo[i];
            const fade = 0.35 + 0.65 * (rr / rows);
            const aDot = (0.05 + hv * 0.55) * fade;
            if (aDot < 0.04) continue;
            const g = h > 0.3;
            const rgb = g ? GOOD_RGB : DOT;
            ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${Math.min(0.6, aDot * (g ? 1.3 : 1)).toFixed(3)})`;
            const s = 0.8 + hv * 1.6;
            ctx.fillRect(x - s / 2, y - s / 2, s, s);
          }
        }
      }

      // eyes: pupils follow the pointer; a blink is a closed line
      ctx.strokeStyle = 'rgba(12,10,9,0.95)';
      ctx.fillStyle = 'rgba(12,10,9,1)';
      ctx.lineWidth = Math.max(2, cat.r * 0.05);
      ctx.lineCap = 'round';
      for (const e of eyes) {
        ctx.beginPath();
        if (blink) {
          ctx.moveTo(e.x - er * 0.8, e.y);
          ctx.lineTo(e.x + er * 0.8, e.y);
          ctx.stroke();
        } else {
          ctx.arc(e.x + po.x, e.y + po.y, pr, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.beginPath();
          ctx.arc(e.x + po.x - pr * 0.35, e.y + po.y - pr * 0.35, pr * 0.28, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(12,10,9,1)';
        }
      }
      // nose and whiskers, in the page's ink and red
      ctx.fillStyle = 'rgba(205,86,72,1)';
      ctx.beginPath();
      ctx.moveTo(cat.x - cat.r * 0.08, cat.y + cat.r * 0.2);
      ctx.lineTo(cat.x + cat.r * 0.08, cat.y + cat.r * 0.2);
      ctx.lineTo(cat.x, cat.y + cat.r * 0.3);
      ctx.closePath();
      ctx.fill();
      const twitch = Math.sin(t * 0.9) > 0.85 ? Math.sin(t * 14) * 0.06 : 0;
      ctx.strokeStyle = 'rgba(12,10,9,0.7)';
      ctx.lineWidth = Math.max(1.2, cat.r * 0.025);
      for (const sgn of [-1, 1])
        for (const k of [-1, 1]) {
          const sx = cat.x + sgn * cat.r * 0.5;
          const sy = cat.y + cat.r * 0.34 + k * cat.r * 0.06;
          const ang2 = k * 0.14 + twitch;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + sgn * Math.cos(ang2) * cat.r * 1.0, sy + Math.sin(ang2) * cat.r * 1.0);
          ctx.stroke();
        }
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

  return <canvas ref={ref} aria-label="schemeow, written in schema text. Move your cursor over it to fix it." role="img" className={`block touch-none ${className}`} />;
}
