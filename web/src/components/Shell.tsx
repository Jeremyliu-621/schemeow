'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { PanelLeft, X } from 'lucide-react';
import { NAV } from '@/lib/nav';
import { GEMINI_NOTE, PROVIDERS, results } from '@/lib/results';

const ALL = NAV.flatMap((g) => g.items);

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname().replace(/\/$/, '') || '/';
  const [open, setOpen] = useState(false);
  const date = results.at ? new Date(results.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
  const title = ALL.find((n) => n.href === path)?.label ?? 'Dashboard';

  return (
    <div className="min-h-screen bg-paper">
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[232px] bg-bg-subtle border-r border-line flex flex-col transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}
        aria-label="Primary navigation"
      >
        <div className="h-[52px] px-5 flex items-center justify-between border-b border-line shrink-0">
          <Link href="/" className="text-[15px] font-semibold tracking-tight">
            <span className="font-mono text-[13px] font-normal text-bad mr-1.5 tracking-[-0.12em]" aria-hidden>=^.^=</span>schemeow
          </Link>
          <button className="lg:hidden text-muted" onClick={() => setOpen(false)} aria-label="Close menu">
            <X size={16} />
          </button>
        </div>
        <nav className="px-2.5 pt-2 flex-1 overflow-y-auto">
          {NAV.map((g) => (
            <div key={g.group} className="mb-5">
              <p className="px-2 mb-2 label !text-faint">{g.group}</p>
              {g.items.map(({ label, href, icon: Icon }) => {
                const active = path === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center gap-2.5 px-2 py-[5px] mb-px text-[14px] rounded-[var(--radius)] ${active ? 'bg-black/[0.07] text-ink font-medium' : 'text-muted hover:bg-black/[0.04] hover:text-ink'}`}
                  >
                    <Icon size={16} strokeWidth={1.6} aria-hidden className={active ? 'text-ink' : 'text-muted'} />
                    {label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="px-4 py-4 border-t border-line text-[12.5px]">
          <p className="label !text-faint mb-2">Checked against</p>
          <ul className="space-y-1.5">
            {PROVIDERS.map((p) => {
              const done = !!results.providers[p.id];
              return (
                <li key={p.id} className="flex items-center justify-between gap-2" title={done ? undefined : GEMINI_NOTE}>
                  <span className="text-body">{p.name}</span>
                  <span className={done ? 'text-good' : 'text-warn'}>{done ? 'Done' : 'Partial'}</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-faint leading-snug">Catalog as of {date}</p>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-ink/20 lg:hidden" onClick={() => setOpen(false)} />}

      <div className="lg:pl-[232px]">
        <header className="sticky top-0 z-20 h-[52px] bg-bg border-b border-line flex items-center gap-3 px-4 sm:px-6">
          <button className="lg:hidden w-8 h-8 -ml-1 flex items-center justify-center text-muted" onClick={() => setOpen(true)} aria-label="Open menu">
            <PanelLeft size={18} strokeWidth={1.5} />
          </button>
          <h1 className="text-[15px] font-medium" style={{ letterSpacing: 0, lineHeight: 1.2 }}>{title}</h1>
        </header>
        <main className="p-5 sm:p-8">
          <div className="mx-auto max-w-[1200px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
