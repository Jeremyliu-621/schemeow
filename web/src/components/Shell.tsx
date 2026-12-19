'use client';

// Dashboard frame after straw's dashboard-shell + sidebar + top-bar:
// a 240px grey sidebar, a 52px top bar with the page title, white content canvas.

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { AppWindow, BookOpen, GitCompareArrows, House, PanelLeft, Stethoscope, TriangleAlert, Wrench } from 'lucide-react';
import { checkedProviders, PROVIDERS, results } from '@/lib/results';

const NAV = [
  { label: 'Overview', href: '/dashboard', icon: House },
  { label: 'Apps', href: '/dashboard/apps', icon: AppWindow },
  { label: 'Broken tools', href: '/dashboard/tools', icon: Wrench },
  { label: 'Reasons', href: '/dashboard/reasons', icon: TriangleAlert },
  { label: 'Fix them', href: '/dashboard/fix', icon: Stethoscope },
  { label: 'API drift', href: '/dashboard/drift', icon: GitCompareArrows },
];

const TITLES: Record<string, string> = { '/dashboard': 'Overview', '/dashboard/apps': 'Apps', '/dashboard/tools': 'Broken tools', '/dashboard/reasons': 'Reasons', '/dashboard/drift': 'API drift', '/dashboard/fix': 'Fix them' };

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname().replace(/\/$/, '') || '/';
  const [open, setOpen] = useState(false);
  const date = results.at ? new Date(results.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';

  return (
    <div className="min-h-screen bg-bg">
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[240px] bg-bg-subtle border-r border-line flex flex-col transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}
        aria-label="Primary navigation"
      >
        <div className="h-[52px] px-5 flex items-center border-b border-line shrink-0">
          <Link href="/" className="text-[15px] font-semibold tracking-tight">
            tool check
          </Link>
        </div>
        <nav className="p-3 flex-1">
          {NAV.map(({ label, href, icon: Icon }) => {
            const active = path === href;
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 px-1.5 py-1 mb-1 text-[14px] rounded-[var(--radius)] transition-colors ${active ? 'bg-black/[0.07] text-ink font-medium' : 'text-muted hover:bg-black/[0.04] hover:text-ink'}`}
              >
                <span className="w-6 h-6 flex items-center justify-center">
                  <Icon size={18} strokeWidth={1.5} aria-hidden />
                </span>
                {label}
              </Link>
            );
          })}
          <p className="mt-6 mb-2 px-1.5 text-[11px] font-medium uppercase text-faint" style={{ letterSpacing: '0.06em' }}>
            Checked against
          </p>
          {PROVIDERS.map((p) => (
            <div key={p.id} className="flex items-center justify-between px-1.5 py-1 text-[13px] text-muted">
              <span>{p.name}</span>
              <span className={`w-1.5 h-1.5 rounded-full ${results.providers[p.id] ? 'bg-[#16a34a]' : 'bg-[#d97706] animate-pulse'}`} title={results.providers[p.id] ? 'Done' : 'Running'} />
            </div>
          ))}
        </nav>
        <div className="p-4 border-t border-line text-[12px] text-muted leading-relaxed">
          <p>
            Catalog snapshot {date}. {checkedProviders.length} of 3 AIs done.
          </p>
          <Link href="/#how" className="inline-flex items-center gap-1.5 mt-2 hover:text-ink">
            <BookOpen size={13} strokeWidth={1.5} /> How it was checked
          </Link>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-black/20 lg:hidden" onClick={() => setOpen(false)} />}

      <header className="fixed top-0 right-0 left-0 lg:left-[240px] z-20 h-[52px] bg-bg border-b border-line flex items-center gap-3 px-4 sm:px-6">
        <button className="lg:hidden w-8 h-8 flex items-center justify-center text-muted" onClick={() => setOpen(true)} aria-label="Open menu">
          <PanelLeft size={18} strokeWidth={1.5} />
        </button>
        <h1 className="text-[15px] font-medium tracking-normal" style={{ letterSpacing: 0, lineHeight: 1.2 }}>
          {TITLES[path] ?? 'Dashboard'}
        </h1>
        <span className="ml-auto text-[13px] text-muted hidden sm:block">Composio tool catalog vs. ChatGPT, Claude and Gemini</span>
      </header>

      <main className="lg:ml-[240px] pt-[52px] min-h-screen bg-card">
        <div className="mx-auto max-w-[1200px] p-5 sm:p-8">{children}</div>
      </main>
    </div>
  );
}
