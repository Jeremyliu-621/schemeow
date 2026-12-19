'use client';

// Every app in Composio's catalog that has a broken tool, by name. Bigger means more broken
// tools; struck through means the whole app fails to load (Composio's SDK throws on it).
// "After the fix" lifts the strike-throughs and turns them green, a wave from the biggest
// down, except the few with a tool no fix can save.

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { APP_HEALTH, fmt, results } from '@/lib/results';

type App = { slug: string; tools: number; broken: number; fixed: number; sdk: boolean };
const APPS: App[] = Object.entries(APP_HEALTH)
  .map(([slug, h]) => ({ slug, tools: results.toolkits[slug]?.tools ?? h.broken, ...h }))
  .sort((a, b) => b.broken - a.broken || a.slug.localeCompare(b.slug));
const MAX = APPS[0]?.broken ?? 1;
const WHOLE = APPS.filter((a) => a.sdk).length;
const STILL = APPS.filter((a) => a.fixed < a.broken).length;
const size = (b: number) => Math.round(12 + 26 * Math.sqrt(b / MAX));

export default function NameWall() {
  const [fixed, setFixed] = useState(false);
  const [hover, setHover] = useState<App | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const touched = useRef(false);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let t: ReturnType<typeof setTimeout>;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !touched.current) {
          touched.current = true;
          t = setTimeout(() => setFixed(true), 2600);
          io.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    io.observe(box.current!);
    return () => (clearTimeout(t), io.disconnect());
  }, []);

  const pick = (v: boolean) => {
    touched.current = true;
    setFixed(v);
  };

  return (
    <div ref={box}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
        <div className="inline-flex p-0.5 rounded-[var(--radius)] bg-panel border border-line" role="group" aria-label="Show the apps">
          {[false, true].map((v) => (
            <button
              key={String(v)}
              aria-pressed={fixed === v}
              onClick={() => pick(v)}
              className={`px-3 py-1 text-[13px] rounded-[var(--radius)] transition-colors ${fixed === v ? 'bg-ink text-white' : 'text-body hover:text-ink'}`}
            >
              {v ? 'After the fix' : 'As Composio ships them'}
            </button>
          ))}
        </div>
        <p className="text-[13px] text-muted min-h-[20px]" aria-live="polite">
          {hover ? (
            <>
              <span className="font-mono text-ink">{hover.slug}</span>: {fmt(hover.broken)} of {fmt(hover.tools)} tools broken
              {hover.sdk ? ', the whole app fails to load' : ''}.{' '}
              <span className={hover.fixed === hover.broken ? 'text-good' : 'text-[#9a6a1c]'}>
                {hover.fixed === hover.broken ? 'All fixed.' : `${fmt(hover.fixed)} fixed.`}
              </span>
            </>
          ) : (
            'Hover a name for its numbers. Click to open it.'
          )}
        </p>
      </div>

      <p className="flex flex-wrap items-baseline justify-center gap-x-4 gap-y-1.5 font-mono leading-[1.15]">
        {APPS.map((a, i) => {
          const saved = fixed && a.fixed === a.broken;
          return (
            <Link
              key={a.slug}
              href={`/dashboard/apps?app=${a.slug}`}
              onMouseEnter={() => setHover(a)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(a)}
              onBlur={() => setHover(null)}
              style={{
                fontSize: size(a.broken),
                transitionDelay: `${(fixed ? i : APPS.length - i) * 7}ms`,
                textDecorationColor: a.sdk && !fixed ? 'currentColor' : 'transparent',
              }}
              className={`tracking-[-0.02em] line-through decoration-[1.5px] transition-[color,text-decoration-color,opacity] duration-500 hover:opacity-100 ${
                saved ? 'text-good' : 'text-bad'
              } ${hover && hover !== a ? 'opacity-40' : 'opacity-100'}`}
            >
              {a.slug}
            </Link>
          );
        })}
      </p>

      <div className="mt-10 pt-5 border-t border-line flex flex-wrap gap-x-8 gap-y-2 text-[13px] text-body">
        <span>
          <span className="font-mono text-bad">name</span> {APPS.length} of {fmt(results.totalToolkits)} apps have a broken tool. Bigger means more broken tools.
        </span>
        <span>
          <span className="font-mono text-bad line-through">name</span> {WHOLE} fail to load at all
        </span>
        <span>
          <span className="font-mono text-good">name</span> {APPS.length - STILL} fully fixed, {STILL} keep a tool no fix can save
        </span>
      </div>
    </div>
  );
}
