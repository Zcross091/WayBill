import {
  ArrowLeftRight,
  LayoutDashboard,
  Receipt,
  Users,
} from 'lucide-react';
import type { WorkspaceView } from './Sidebar';

interface MobileBottomNavProps {
  activeView: WorkspaceView;
  expenseCount: number;
  transferCount: number;
  onSelectView: (view: WorkspaceView) => void;
}

export function MobileBottomNav({
  activeView,
  expenseCount,
  transferCount,
  onSelectView,
}: MobileBottomNavProps) {
  const tabs: Array<{
    id: WorkspaceView;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'receipts', label: 'Receipts', icon: Receipt, count: expenseCount },
    { id: 'travelers', label: 'Travelers', icon: Users },
    {
      id: 'settlement',
      label: 'Settle Up',
      icon: ArrowLeftRight,
      count: transferCount,
    },
  ];

  return (
    <nav
      aria-label="Mobile workspace navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 items-center px-1"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = activeView === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectView(tab.id)}
            aria-current={active ? 'page' : undefined}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
              active
                ? 'text-blue-700 font-semibold'
                : 'text-slate-500 hover:text-slate-900 font-medium'
            }`}
          >
            <span className="relative inline-flex items-center justify-center">
              <Icon className="h-5 w-5" aria-hidden="true" />
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span className="ml-1 font-mono text-[10px] tabular-nums text-slate-400">
                  {tab.count}
                </span>
              )}
            </span>
            <span className="text-[11px] leading-tight whitespace-nowrap">
              {tab.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
