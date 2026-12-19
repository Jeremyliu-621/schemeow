import { AppWindow, Bug, CircleHelp, GitCompareArrows, LayoutGrid, Wrench } from 'lucide-react';

export const NAV = [
  {
    group: 'What breaks',
    items: [
      { label: 'Overview', href: '/dashboard', icon: LayoutGrid },
      { label: 'Apps', href: '/dashboard/apps', icon: AppWindow },
      { label: 'Broken tools', href: '/dashboard/tools', icon: Bug },
      { label: 'Why they break', href: '/dashboard/reasons', icon: CircleHelp },
    ],
  },
  {
    group: 'What to do',
    items: [
      { label: 'Fixes', href: '/dashboard/fix', icon: Wrench },
      { label: 'API drift', href: '/dashboard/drift', icon: GitCompareArrows },
    ],
  },
];
