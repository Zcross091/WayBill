import { Menu, Plus } from 'lucide-react';
import type { WorkspaceView } from './Sidebar';

interface TopBarProps {
  tripName: string;
  activeView: WorkspaceView;
  canAddExpense: boolean;
  onOpenMobileMenu: () => void;
  onOpenAddExpense: () => void;
}

const VIEW_LABELS: Record<WorkspaceView, string> = {
  overview: 'Overview',
  receipts: 'Receipts',
  travelers: 'Travelers',
  settlement: 'Settle Up',
};

export function TopBar({
  tripName,
  activeView,
  canAddExpense,
  onOpenMobileMenu,
  onOpenAddExpense,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-20 h-14 lg:h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 text-sm min-w-0"
        >
          <span className="hidden sm:inline text-slate-400 whitespace-nowrap shrink-0">
            Trips
          </span>
          <span
            className="hidden sm:inline text-slate-300 shrink-0"
            aria-hidden="true"
          >
            /
          </span>
          <span className="font-medium text-slate-900 truncate max-w-[160px] sm:max-w-[260px] md:max-w-none">
            {tripName}
          </span>
          <span className="text-slate-300 shrink-0" aria-hidden="true">
            /
          </span>
          <span className="text-slate-600 whitespace-nowrap shrink-0">
            {VIEW_LABELS[activeView]}
          </span>
        </nav>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onOpenAddExpense}
          disabled={!canAddExpense}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-blue-700 text-sm font-medium text-white hover:bg-blue-800 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          Add Expense
        </button>
      </div>
    </header>
  );
}
