import { useState } from 'react';
import {
  ArrowLeftRight,
  LayoutDashboard,
  Plus,
  Receipt,
  Users,
  X,
} from 'lucide-react';
import type { CurrencyCode, Trip } from '../types/trip';
import { CURRENCY_META } from '../utils/format';

export type WorkspaceView = 'overview' | 'receipts' | 'travelers' | 'settlement';

interface SidebarProps {
  trips: Trip[];
  activeTrip: Trip;
  activeView: WorkspaceView;
  expenseCount: number;
  travelerCount: number;
  transferCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectView: (view: WorkspaceView) => void;
  onSelectTrip: (tripId: string) => void;
  onOpenNewTrip: () => void;
  onDeleteTrip: (tripId: string) => void;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onOpenExchangeRates: () => void;
}

export function Sidebar({
  trips,
  activeTrip,
  activeView,
  expenseCount,
  travelerCount,
  transferCount,
  mobileOpen,
  onCloseMobile,
  onSelectView,
  onSelectTrip,
  onOpenNewTrip,
  onDeleteTrip,
  onChangeCurrency,
  onOpenExchangeRates,
}: SidebarProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const navItems: Array<{
    id: WorkspaceView;
    label: string;
    count?: number;
    icon: typeof LayoutDashboard;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'receipts', label: 'Receipts', count: expenseCount, icon: Receipt },
    { id: 'travelers', label: 'Travelers', count: travelerCount, icon: Users },
    {
      id: 'settlement',
      label: 'Settle Up',
      count: transferCount,
      icon: ArrowLeftRight,
    },
  ];

  const handleNavClick = (view: WorkspaceView) => {
    onSelectView(view);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      {/* Brand Wordmark */}
      <div className="flex h-16 items-center justify-between px-6 border-b border-slate-200">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          Waybill
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Trip Switcher */}
      <div className="px-4 py-5 border-b border-slate-200">
        <div className="flex items-center justify-between mb-2 px-1">
          <label
            htmlFor="trip-selector"
            className="text-xs font-medium text-slate-500"
          >
            Active trip
          </label>
          <button
            type="button"
            onClick={() => {
              setConfirmingDelete(false);
              onOpenNewTrip();
              onCloseMobile();
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 rounded"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New Trip
          </button>
        </div>
        <select
          id="trip-selector"
          value={activeTrip.id}
          onChange={(e) => {
            setConfirmingDelete(false);
            onSelectTrip(e.target.value);
            onCloseMobile();
          }}
          className="w-full h-10 rounded-lg border border-slate-200 bg-slate-50 pl-3 pr-8 text-sm font-medium text-slate-900 truncate focus:border-blue-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-700/15"
        >
          {trips.map((trip) => (
            <option key={trip.id} value={trip.id}>
              {trip.name}
            </option>
          ))}
        </select>

        {trips.length > 1 && (
          <div className="mt-2 px-1 flex items-center justify-end gap-2 text-xs">
            {confirmingDelete ? (
              <>
                <span className="text-slate-500">Delete trip?</span>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmingDelete(false);
                    onDeleteTrip(activeTrip.id);
                  }}
                  className="font-medium text-red-700 hover:text-red-800 whitespace-nowrap"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="text-slate-500 hover:text-slate-800 whitespace-nowrap"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="text-slate-400 hover:text-red-700 transition-colors whitespace-nowrap"
              >
                Delete active trip
              </button>
            )}
          </div>
        )}
      </div>

      {/* Primary Workspace Navigation */}
      <nav aria-label="Workspace sections" className="flex-1 px-4 py-5 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between h-10 px-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-white' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.count === 'number' && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    isActive ? 'text-slate-300' : 'text-slate-400'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Currency Preference Footer */}
      <div className="px-4 py-4 border-t border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="currency-selector"
            className="text-xs font-medium text-slate-500 whitespace-nowrap"
          >
            Base currency
          </label>
          <button
            type="button"
            onClick={() => {
              onOpenExchangeRates();
              onCloseMobile();
            }}
            className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 rounded"
          >
            Exchange rates
          </button>
        </div>
        <select
          id="currency-selector"
          value={activeTrip.currency}
          onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
          className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
        >
          {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
            <option key={code} value={code}>
              {CURRENCY_META[code].label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile slide-over sidebar */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
