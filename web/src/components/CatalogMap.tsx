'use client';

// Every app in Composio's catalog as one character: the first letter of its name, in
// alphabetical order, so the grid reads like the catalog's index. Apps with a broken tool are
// red; after the fix they turn green, except the few that still have a tool no fix can save.
//
// On first view a scan line runs through the grid and finds the broken apps, then a second
// pass fixes them. Hover (or search) any app to see its numbers; click to open it.

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { APP_HEALTH, fmt, results } from '@/lib/results';
import { BAD_RGB, GOOD_RGB, GLITCH, hash } from '@/lib/schemaText';

type App = { slug: string; tools: number; broken: number; fixed: number; sdk: boolean };
type Mode = 'shipped' | 'fixed';

const APPS: App[] = Object.entries(results.toolkits)
  .map(([slug, v]) => ({ slug, tools: v.tools, ...(APP_HEALTH[slug] ?? { broken: 0, fixed: 0, sdk: false }) }))
  .sort((a, b) => a.slug.localeCompare(b.slug));
const BROKEN_APPS = APPS.filter((a) => a.broken > 0);
const STILL = BROKEN_APPS.filter((a) => a.fixed < a.broken);
const WHOLE = BROKEN_APPS.filter((a) => a.sdk);

const FAINT = [190, 185, 180];
const INK = [12, 10, 9];
const SCAN_MS = 2600;
const FIX_MS = 2200;

export default function CatalogMap() {
  const ref = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('shipped');
  const [hover, setHover] = useState<{ i: number; x: number; y: number } | null>(null);
  const [query, setQuery] = useState('');
  // animation clock: when the current mode's sweep started (ms, performance.now based)
  const anim = useRef({ scanStart: -1, fixStart: -1, mode: 'shipped' as Mode, hover: -1, found: -1, started: false });
  const layout = useRef({ cols: 1, cw: 12, ch: 18 });

  const found = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/\s+/g, '_');
    if (!q) return -1;
    const exact = APPS.findIndex((a) => a.slug === q);
    return exact >= 0 ? exact : APPS.findIndex((a) => a.slug.startsWith(q));
  }, [query]);

  useEffect(() => {
    anim.current.found = found;
  }, [found]);

  const setModeAnimated = (m: Mode) => {
    const a = anim.current;
    if (m === a.mode) return;
    a.mode = m;
    if (m === 'fixed') a.fixStart = performance.now();
    else (a.scanStart = performance.now()), (a.fixStart = -1);
    setMode(m);
  };

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const a = anim.current;
    let raf = 0;
    let last = 0;
    let visible = false;
    let W = 0;
    let H = 0;
    let autoFix: ReturnType<typeof setTimeout> | undefined;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      W = r.width;
      const cw = Math.max(7.5, Math.min(13, W / 92));
      const cols = Math.floor(W / cw);
      const ch = cw * 1.45;
      const rows = Math.ceil(APPS.length / cols);
      H = rows * ch;
      canvas.style.height = `${H}px`;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const mono = getComputedStyle(document.body).getPropertyValue('--font-geist-mono').trim();
      ctx.font = `${Math.round(cw * 0.98)}px ${mono || 'ui-monospace'}, monospace`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      layout.current = { cols, cw: W / cols, ch };
    };

    const draw = (now: number) => {
      const { cols, cw, ch } = layout.current;
      const rows = Math.ceil(APPS.length / cols);
      ctx.clearRect(0, 0, W, H);
      // scan progress: 0..1 across rows; fix progress: 0..1 across columns
      const scan = still ? 1 : a.scanStart < 0 ? 0 : Math.min(1, (now - a.scanStart) / SCAN_MS);
      const fix = a.fixStart < 0 ? 0 : still ? 1 : Math.min(1, (now - a.fixStart) / FIX_MS);
      const scanRow = scan * (rows + 2) - 1;
      const fixCol = fix * (cols + 4) - 2;

      for (let i = 0; i < APPS.length; i++) {
        const app = APPS[i];
        const r = Math.floor(i / cols);
        const c = i % cols;
        const x = c * cw + cw / 2;
        const y = r * ch + ch / 2;
        let chr = app.slug[0].toUpperCase();
        if (/[0-9]/.test(chr)) chr = app.slug[0];
        let rgb = FAINT;
        let alpha = 0.55;
        const seen = r < scanRow;
        const atScan = Math.abs(r - scanRow) < 0.9 && scan < 1;
        if (atScan) {
          rgb = INK;
          alpha = 0.5;
          if (app.broken) chr = GLITCH[Math.floor(hash(i, Math.floor(now / 70)) * GLITCH.length)];
        } else if (app.broken && seen) {
          const fixedHere = a.mode === 'fixed' && c < fixCol && app.fixed === app.broken;
          const atFix = a.mode === 'fixed' && Math.abs(c - fixCol) < 1.5 && fix < 1;
          if (atFix) {
            chr = GLITCH[Math.floor(hash(i, Math.floor(now / 60)) * GLITCH.length)];
            rgb = INK;
            alpha = 0.9;
          } else if (fixedHere) {
            rgb = GOOD_RGB;
            alpha = 1;
          } else {
            rgb = BAD_RGB;
            alpha = 1;
          }
        }
        if (app.broken && seen && !atScan) {
          const g = rgb === GOOD_RGB;
          const b = rgb === BAD_RGB;
          if (g || b) {
            ctx.fillStyle = g ? 'rgba(63,125,78,0.12)' : 'rgba(180,72,61,0.12)';
            ctx.fillRect(c * cw + 0.5, r * ch + 1.5, cw - 1, ch - 3);
          }
        }
        const lit = i === a.hover || i === a.found;
        if (lit) {
          ctx.fillStyle = 'rgba(12,10,9,0.9)';
          ctx.fillRect(c * cw + 0.5, r * ch + 1, cw - 1, ch - 2);
          rgb = [255, 255, 255];
          alpha = 1;
        }
        ctx.font = ctx.font.replace(/^(bold )?/, app.broken && seen && !lit ? 'bold ' : '');
        ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
        ctx.fillText(chr, x, y + 0.5);
      }
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || now - last < 1000 / 30) return;
      last = now;
      draw(now);
    };

    resize();
    const ro = new ResizeObserver(() => (resize(), draw(performance.now())));
    ro.observe(canvas);
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (visible && !a.started) {
          a.started = true;
          a.scanStart = performance.now();
          if (!still) autoFix = setTimeout(() => setModeAnimated('fixed'), SCAN_MS + 1800);
        }
        if (visible) draw(performance.now());
      },
      { threshold: 0.35 },
    );
    io.observe(canvas);
    if (still) {
      a.started = true;
      draw(0);
    }
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(autoFix);
      ro.disconnect();
      io.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const at = (e: React.MouseEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const { cols, cw, ch } = layout.current;
    const c = Math.floor((e.clientX - r.left) / cw);
    const row = Math.floor((e.clientY - r.top) / ch);
    const i = row * cols + c;
    return c >= 0 && c < cols && i >= 0 && i < APPS.length ? i : -1;
  };

  const shown = hover?.i ?? (found >= 0 ? found : -1);
  const app = shown >= 0 ? APPS[shown] : null;
  const pos = (() => {
    if (hover) return { x: hover.x, y: hover.y };
    if (found < 0) return null;
    const { cols, cw, ch } = layout.current;
    return { x: (found % cols) * cw + cw / 2, y: Math.floor(found / cols) * ch };
  })();

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="inline-flex p-0.5 rounded-[var(--radius)] bg-panel border border-line" role="group" aria-label="Show the catalog">
          {(['shipped', 'fixed'] as Mode[]).map((m) => (
            <button
              key={m}
              aria-pressed={mode === m}
              onClick={() => setModeAnimated(m)}
              className={`px-3 py-1 text-[13px] rounded-[var(--radius)] transition-colors ${mode === m ? 'bg-ink text-white' : 'text-body hover:text-ink'}`}
            >
              {m === 'shipped' ? 'As Composio ships them' : 'After the fix'}
            </button>
          ))}
        </div>
        <label className="relative">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find an app, e.g. github"
            aria-label="Find an app in the map"
            className="w-[230px] pl-8 pr-3 py-1.5 text-[13px] rounded-[var(--radius)] border border-line bg-paper placeholder:text-faint focus:outline-none focus:border-ink"
          />
        </label>
      </div>

      <div ref={wrap} className="relative">
        <canvas
          ref={ref}
          role="img"
          aria-label={`${fmt(APPS.length)} apps in alphabetical order. ${BROKEN_APPS.length} have a broken tool; after the fix ${STILL.length} still do.`}
          className="block w-full cursor-pointer"
          onMouseMove={(e) => {
            const i = at(e);
            anim.current.hover = i;
            const r = ref.current!.getBoundingClientRect();
            setHover(i >= 0 ? { i, x: e.clientX - r.left, y: e.clientY - r.top } : null);
          }}
          onMouseLeave={() => ((anim.current.hover = -1), setHover(null))}
          onClick={(e) => {
            const i = at(e);
            if (i >= 0) router.push(APPS[i].broken ? `/dashboard/apps?app=${APPS[i].slug}` : '/dashboard/apps');
          }}
        />
        {app && pos && (
          <div
            className="pointer-events-none absolute z-10 w-[250px] -translate-x-1/2 rounded-[var(--radius)] border border-line-strong bg-paper px-3.5 py-3 shadow-[0_12px_30px_-12px_rgba(0,0,0,0.25)]"
            style={{ left: Math.min(Math.max(pos.x, 125), (wrap.current?.clientWidth ?? 9999) - 125), top: pos.y + 26 }}
          >
            <p className="font-mono text-[13px] text-ink truncate">{app.slug}</p>
            <p className="mt-1 text-[12.5px] text-muted">{fmt(app.tools)} tools</p>
            {app.broken === 0 ? (
              <p className="mt-2 text-[12.5px] text-body">Every tool works.</p>
            ) : (
              <div className="mt-2 space-y-1 text-[12.5px]">
                <p className="text-bad">
                  {fmt(app.broken)} broken{app.sdk ? ': the whole app fails to load' : ''}
                </p>
                <p className={app.fixed === app.broken ? 'text-good' : 'text-[#9a6a1c]'}>
                  {app.fixed === app.broken ? 'All fixed' : `${fmt(app.fixed)} of ${fmt(app.broken)} fixed`}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-body">
        <span><span className="font-mono text-faint mr-1.5">A</span>{fmt(APPS.length - BROKEN_APPS.length)} apps that work</span>
        <span><span className="font-mono font-bold text-bad mr-1.5">A</span>{BROKEN_APPS.length} with a broken tool ({WHOLE.length} fail to load at all)</span>
        <span><span className="font-mono font-bold text-good mr-1.5">A</span>{BROKEN_APPS.length - STILL.length} fully fixed</span>
        <span className="text-muted">{STILL.length} keep a tool no fix can save</span>
      </div>
    </div>
  );
}
