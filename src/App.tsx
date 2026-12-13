import { useEffect, useMemo, useState } from 'react';
import { ExchangeRatesModal } from './components/ExchangeRatesModal';
import { ExpenseModal } from './components/ExpenseModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { NewTripModal } from './components/NewTripModal';
import { OverviewView } from './components/OverviewView';
import { PhotoLightboxModal } from './components/PhotoLightboxModal';
import { PostSettlementGuardModal } from './components/PostSettlementGuardModal';
import { ReceiptsView } from './components/ReceiptsView';
import { SettlementView } from './components/SettlementView';
import { Sidebar, type WorkspaceView } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { TravelersView } from './components/TravelersView';
import { SEED_EXPENSE_PHOTOS, TRIP_COVER_ASSET } from './data/photoAssets';
import { SEED_TRIPS } from './data/seedTrips';
import type {
  CurrencyCode,
  Expense,
  RecordedSettlement,
  SettlementTransfer,
  Trip,
} from './types/trip';
import {
  CURRENCY_META,
  TRAVELER_PALETTE,
  createDefaultExchangeRates,
} from './utils/format';
import { calculateTripSummary, createTraveler } from './utils/settlement';

const STORAGE_KEY = 'waybill_trips_v2';
const LEGACY_STORAGE_KEY = 'waybill_trips_v1';
const ACTIVE_TRIP_KEY = 'waybill_active_trip_v1';

interface PendingProtectedAction {
  type: 'edit' | 'delete';
  expenseTitle: string;
  expenseId?: string;
  expenseData?: Omit<Expense, 'id'>;
}

/**
 * Safely migrates any legacy v1 trip objects (amountCents -> amountMinor, currency, exchangeRates)
 * so existing localStorage trips never crash or lose data.
 */
function migrateTrip(raw: Record<string, unknown>): Trip {
  const baseCurrency: CurrencyCode =
    typeof raw.currency === 'string' && raw.currency in CURRENCY_META
      ? (raw.currency as CurrencyCode)
      : 'USD';

  const defaultRates = createDefaultExchangeRates();
  const rawRates = (raw.exchangeRates as Record<string, number> | undefined) ?? {};
  const exchangeRates = { ...defaultRates };
  for (const key of Object.keys(defaultRates) as CurrencyCode[]) {
    if (typeof rawRates[key] === 'number' && rawRates[key] > 0) {
      exchangeRates[key] = rawRates[key];
    }
  }

  const rawExpenses = Array.isArray(raw.expenses)
    ? (raw.expenses as Array<Record<string, unknown>>)
    : [];

  const expenses: Expense[] = rawExpenses.map((e) => {
    const expCurrency: CurrencyCode =
      typeof e.currency === 'string' && e.currency in CURRENCY_META
        ? (e.currency as CurrencyCode)
        : baseCurrency;
    const amountMinor =
      typeof e.amountMinor === 'number'
        ? e.amountMinor
        : typeof e.amountCents === 'number'
          ? e.amountCents
          : 0;
    const exactSharesMinor =
      (e.exactSharesMinor as Record<string, number> | undefined) ??
      (e.exactSharesCents as Record<string, number> | undefined);

    const expenseId = String(e.id);
    const photoUrl =
      typeof e.photoUrl === 'string'
        ? e.photoUrl
        : e.photoUrl === undefined
          ? SEED_EXPENSE_PHOTOS[expenseId]
          : undefined;

    return {
      id: expenseId,
      title: String(e.title ?? ''),
      category: (e.category as Expense['category']) ?? 'other',
      currency: expCurrency,
      amountMinor,
      fxRateOverride:
        typeof e.fxRateOverride === 'number' && e.fxRateOverride > 0
          ? e.fxRateOverride
          : undefined,
      paidById: String(e.paidById ?? ''),
      participantIds: Array.isArray(e.participantIds)
        ? e.participantIds.map(String)
        : [],
      splitMode: e.splitMode === 'exact' ? 'exact' : 'equal',
      exactSharesMinor,
      date: String(e.date ?? ''),
      note: typeof e.note === 'string' ? e.note : undefined,
      photoUrl: photoUrl || undefined,
    };
  });

  const rawSettlements = Array.isArray(raw.settlements)
    ? (raw.settlements as Array<Record<string, unknown>>)
    : [];

  const settlements: RecordedSettlement[] = rawSettlements.map((s) => ({
    id: String(s.id),
    fromId: String(s.fromId),
    toId: String(s.toId),
    currency:
      typeof s.currency === 'string' && s.currency in CURRENCY_META
        ? (s.currency as CurrencyCode)
        : baseCurrency,
    amountMinor:
      typeof s.amountMinor === 'number'
        ? s.amountMinor
        : typeof s.amountCents === 'number'
          ? s.amountCents
          : 0,
    date: String(s.date ?? ''),
  }));

  const tripId = String(raw.id);
  const coverPhotoUrl =
    typeof raw.coverPhotoUrl === 'string'
      ? raw.coverPhotoUrl
      : raw.coverPhotoUrl === undefined && tripId === 'trip_kyoto_autumn'
        ? TRIP_COVER_ASSET.src
        : undefined;

  return {
    id: tripId,
    name: String(raw.name ?? 'Untitled Trip'),
    coverPhotoUrl: coverPhotoUrl || undefined,
    currency: baseCurrency,
    exchangeRates,
    travelers: Array.isArray(raw.travelers)
      ? (raw.travelers as Trip['travelers'])
      : [],
    expenses,
    settlements,
    lastPostSettlementChange:
      (raw.lastPostSettlementChange as Trip['lastPostSettlementChange']) ?? null,
    createdAt: String(raw.createdAt ?? todayIso()),
  };
}

function loadInitialTrips(): Trip[] {
  try {
    const rawV2 = window.localStorage.getItem(STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Array<Record<string, unknown>>;
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map(migrateTrip);
      }
    }
    const rawV1 = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawV1) {
      const parsed = JSON.parse(rawV1) as Array<Record<string, unknown>>;
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map(migrateTrip);
      }
    }
  } catch {
    // Fall back to seed data if storage is unavailable or malformed
  }
  return SEED_TRIPS;
}

function loadActiveTripId(trips: Trip[]): string {
  try {
    const saved = window.localStorage.getItem(ACTIVE_TRIP_KEY);
    if (saved && trips.some((t) => t.id === saved)) {
      return saved;
    }
  } catch {
    // Ignore storage read errors
  }
  return trips[0].id;
}

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function App() {
  const [trips, setTrips] = useState<Trip[]>(() => loadInitialTrips());
  const [activeTripId, setActiveTripId] = useState<string>(() =>
    loadActiveTripId(loadInitialTrips())
  );
  const [activeView, setActiveView] = useState<WorkspaceView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [viewingPhotoExpense, setViewingPhotoExpense] =
    useState<Expense | null>(null);
  const [newTripModalOpen, setNewTripModalOpen] = useState(false);
  const [fxModalOpen, setFxModalOpen] = useState(false);
  const [pendingGuard, setPendingGuard] =
    useState<PendingProtectedAction | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trips));
    } catch {
      // Ignore storage quota errors
    }
  }, [trips]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ACTIVE_TRIP_KEY, activeTripId);
    } catch {
      // Ignore storage errors
    }
  }, [activeTripId]);

  const activeTrip = useMemo(
    () => trips.find((t) => t.id === activeTripId) ?? trips[0],
    [trips, activeTripId]
  );

  const calculation = useMemo(
    () => calculateTripSummary(activeTrip),
    [activeTrip]
  );

  const updateActiveTrip = (updater: (trip: Trip) => Trip) => {
    setTrips((prev) =>
      prev.map((t) => (t.id === activeTrip.id ? updater(t) : t))
    );
  };

  const applyEditExpense = (
    expenseData: Omit<Expense, 'id'>,
    existingId: string,
    mode: 'normal' | 'keep-payments' | 'reset-payments'
  ) => {
    updateActiveTrip((trip) => ({
      ...trip,
      expenses: trip.expenses.map((e) =>
        e.id === existingId ? { ...expenseData, id: existingId } : e
      ),
      settlements: mode === 'reset-payments' ? [] : trip.settlements,
      lastPostSettlementChange:
        mode === 'keep-payments'
          ? {
              action: 'edited',
              expenseTitle: expenseData.title,
              timestamp: new Date().toISOString(),
            }
          : mode === 'reset-payments'
            ? null
            : trip.lastPostSettlementChange,
    }));
  };

  const applyDeleteExpense = (
    expenseId: string,
    expenseTitle: string,
    mode: 'normal' | 'keep-payments' | 'reset-payments'
  ) => {
    updateActiveTrip((trip) => ({
      ...trip,
      expenses: trip.expenses.filter((e) => e.id !== expenseId),
      settlements: mode === 'reset-payments' ? [] : trip.settlements,
      lastPostSettlementChange:
        mode === 'keep-payments'
          ? {
              action: 'deleted',
              expenseTitle,
              timestamp: new Date().toISOString(),
            }
          : mode === 'reset-payments'
            ? null
            : trip.lastPostSettlementChange,
    }));
  };

  const handleSaveExpense = (
    expenseData: Omit<Expense, 'id'>,
    existingId?: string
  ) => {
    if (existingId) {
      if (activeTrip.settlements.length > 0) {
        setPendingGuard({
          type: 'edit',
          expenseTitle: expenseData.title,
          expenseId: existingId,
          expenseData,
        });
        return;
      }
      applyEditExpense(expenseData, existingId, 'normal');
      return;
    }

    updateActiveTrip((trip) => {
      const nextExpense: Expense = {
        ...expenseData,
        id: `exp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      };
      return {
        ...trip,
        expenses: [nextExpense, ...trip.expenses],
      };
    });
  };

  const handleRequestDeleteExpense = (expense: Expense) => {
    if (activeTrip.settlements.length > 0) {
      setPendingGuard({
        type: 'delete',
        expenseTitle: expense.title,
        expenseId: expense.id,
      });
      return;
    }
    applyDeleteExpense(expense.id, expense.title, 'normal');
  };

  const handleResolveGuard = (choice: 'keep' | 'reset') => {
    if (!pendingGuard || !pendingGuard.expenseId) {
      setPendingGuard(null);
      return;
    }
    const mode = choice === 'keep' ? 'keep-payments' : 'reset-payments';
    if (pendingGuard.type === 'delete') {
      applyDeleteExpense(
        pendingGuard.expenseId,
        pendingGuard.expenseTitle,
        mode
      );
    } else if (pendingGuard.type === 'edit' && pendingGuard.expenseData) {
      applyEditExpense(pendingGuard.expenseData, pendingGuard.expenseId, mode);
    }
    setPendingGuard(null);
  };

  const handleAddTraveler = (name: string) => {
    updateActiveTrip((trip) => ({
      ...trip,
      travelers: [
        ...trip.travelers,
        createTraveler(name, trip.travelers.length, TRAVELER_PALETTE),
      ],
    }));
  };

  const handleRenameTraveler = (travelerId: string, name: string) => {
    updateActiveTrip((trip) => ({
      ...trip,
      travelers: trip.travelers.map((t) =>
        t.id === travelerId ? { ...t, name } : t
      ),
    }));
  };

  const handleRemoveTraveler = (travelerId: string) => {
    updateActiveTrip((trip) => ({
      ...trip,
      travelers: trip.travelers.filter((t) => t.id !== travelerId),
    }));
  };

  const handleRecordSettlement = (transfer: SettlementTransfer) => {
    updateActiveTrip((trip) => ({
      ...trip,
      settlements: [
        {
          id: `stl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          fromId: transfer.fromId,
          toId: transfer.toId,
          currency: trip.currency,
          amountMinor: transfer.amountMinor,
          date: todayIso(),
        },
        ...trip.settlements,
      ],
    }));
  };

  const handleUndoSettlement = (settlementId: string) => {
    updateActiveTrip((trip) => {
      const nextSettlements = trip.settlements.filter(
        (s) => s.id !== settlementId
      );
      return {
        ...trip,
        settlements: nextSettlements,
        lastPostSettlementChange:
          nextSettlements.length === 0 ? null : trip.lastPostSettlementChange,
      };
    });
  };

  const handleChangeCurrency = (currency: CurrencyCode) => {
    updateActiveTrip((trip) => ({ ...trip, currency }));
  };

  const handleSaveExchangeRates = (
    exchangeRates: Record<CurrencyCode, number>
  ) => {
    updateActiveTrip((trip) => ({ ...trip, exchangeRates }));
  };

  const handleDismissPostSettlementNotice = () => {
    updateActiveTrip((trip) => ({ ...trip, lastPostSettlementChange: null }));
  };

  const handleCreateTrip = (payload: {
    name: string;
    currency: CurrencyCode;
    travelerNames: string[];
    coverPhotoUrl?: string;
  }) => {
    const newTrip: Trip = {
      id: `trip_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: payload.name,
      coverPhotoUrl: payload.coverPhotoUrl,
      currency: payload.currency,
      exchangeRates: createDefaultExchangeRates(),
      travelers: payload.travelerNames.map((name, idx) =>
        createTraveler(name, idx, TRAVELER_PALETTE)
      ),
      expenses: [],
      settlements: [],
      lastPostSettlementChange: null,
      createdAt: todayIso(),
    };
    setTrips((prev) => [newTrip, ...prev]);
    setActiveTripId(newTrip.id);
    setActiveView('overview');
  };

  const handleDeleteTrip = (tripId: string) => {
    setTrips((prev) => {
      if (prev.length <= 1) return prev;
      const remaining = prev.filter((t) => t.id !== tripId);
      if (activeTripId === tripId && remaining[0]) {
        setActiveTripId(remaining[0].id);
        setActiveView('overview');
      }
      return remaining;
    });
  };

  const openAddExpenseModal = () => {
    setEditingExpense(null);
    setExpenseModalOpen(true);
  };

  const openEditExpenseModal = (expense: Expense) => {
    setEditingExpense(expense);
    setExpenseModalOpen(true);
  };

  return (
    <div className="min-h-dvh flex bg-slate-50 text-slate-900">
      <Sidebar
        trips={trips}
        activeTrip={activeTrip}
        activeView={activeView}
        expenseCount={activeTrip.expenses.length}
        travelerCount={activeTrip.travelers.length}
        transferCount={calculation.transfers.length}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectView={setActiveView}
        onSelectTrip={(id) => {
          setActiveTripId(id);
          setActiveView('overview');
        }}
        onOpenNewTrip={() => setNewTripModalOpen(true)}
        onDeleteTrip={handleDeleteTrip}
        onChangeCurrency={handleChangeCurrency}
        onOpenExchangeRates={() => setFxModalOpen(true)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          tripName={activeTrip.name}
          activeView={activeView}
          canAddExpense={activeTrip.travelers.length > 0}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenAddExpense={openAddExpenseModal}
        />

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-24 lg:pb-8">
          {activeView === 'overview' && (
            <OverviewView
              trip={activeTrip}
              calc={calculation}
              onNavigate={setActiveView}
              onOpenAddExpense={openAddExpenseModal}
              onEditExpense={openEditExpenseModal}
              onViewPhoto={setViewingPhotoExpense}
              onRecordSettlement={handleRecordSettlement}
              onDismissPostSettlementNotice={handleDismissPostSettlementNotice}
            />
          )}

          {activeView === 'receipts' && (
            <ReceiptsView
              trip={activeTrip}
              onOpenAddExpense={openAddExpenseModal}
              onEditExpense={openEditExpenseModal}
              onDeleteExpense={handleRequestDeleteExpense}
              onViewPhoto={setViewingPhotoExpense}
            />
          )}

          {activeView === 'travelers' && (
            <TravelersView
              trip={activeTrip}
              calc={calculation}
              onAddTraveler={handleAddTraveler}
              onRenameTraveler={handleRenameTraveler}
              onRemoveTraveler={handleRemoveTraveler}
            />
          )}

          {activeView === 'settlement' && (
            <SettlementView
              trip={activeTrip}
              calc={calculation}
              onRecordSettlement={handleRecordSettlement}
              onUndoSettlement={handleUndoSettlement}
              onDismissPostSettlementNotice={handleDismissPostSettlementNotice}
            />
          )}
        </main>
      </div>

      <MobileBottomNav
        activeView={activeView}
        expenseCount={activeTrip.expenses.length}
        transferCount={calculation.transfers.length}
        onSelectView={setActiveView}
      />

      <PhotoLightboxModal
        expense={viewingPhotoExpense}
        trip={activeTrip}
        onClose={() => setViewingPhotoExpense(null)}
        onEditExpense={openEditExpenseModal}
      />

      <ExpenseModal
        open={expenseModalOpen}
        baseCurrency={activeTrip.currency}
        exchangeRates={activeTrip.exchangeRates}
        travelers={activeTrip.travelers}
        editingExpense={editingExpense}
        hasRecordedSettlements={activeTrip.settlements.length > 0}
        onClose={() => {
          setExpenseModalOpen(false);
          setEditingExpense(null);
        }}
        onSave={handleSaveExpense}
      />

      <NewTripModal
        open={newTripModalOpen}
        onClose={() => setNewTripModalOpen(false)}
        onCreateTrip={handleCreateTrip}
      />

      <ExchangeRatesModal
        open={fxModalOpen}
        baseCurrency={activeTrip.currency}
        exchangeRates={activeTrip.exchangeRates}
        usedCurrencies={calculation.usedCurrencies}
        onClose={() => setFxModalOpen(false)}
        onSaveRates={handleSaveExchangeRates}
      />

      <PostSettlementGuardModal
        open={pendingGuard !== null}
        action={pendingGuard?.type ?? 'edit'}
        expenseTitle={pendingGuard?.expenseTitle ?? ''}
        recordedCount={activeTrip.settlements.length}
        onCancel={() => setPendingGuard(null)}
        onKeepPaymentsAndApply={() => handleResolveGuard('keep')}
        onResetPaymentsAndApply={() => handleResolveGuard('reset')}
      />
    </div>
  );
}
