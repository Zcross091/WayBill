import { useEffect, useMemo, useState } from 'react';
import { ExpenseModal } from './components/ExpenseModal';
import { NewTripModal } from './components/NewTripModal';
import { OverviewView } from './components/OverviewView';
import { ReceiptsView } from './components/ReceiptsView';
import { SettlementView } from './components/SettlementView';
import { Sidebar, type WorkspaceView } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { TravelersView } from './components/TravelersView';
import { SEED_TRIPS } from './data/seedTrips';
import type {
  CurrencyCode,
  Expense,
  SettlementTransfer,
  Trip,
} from './types/trip';
import { TRAVELER_PALETTE } from './utils/format';
import { calculateTripSummary, createTraveler } from './utils/settlement';

const STORAGE_KEY = 'waybill_trips_v1';
const ACTIVE_TRIP_KEY = 'waybill_active_trip_v1';

function loadInitialTrips(): Trip[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_TRIPS;
    const parsed = JSON.parse(raw) as Trip[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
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
  const [newTripModalOpen, setNewTripModalOpen] = useState(false);

  // Sync trips to localStorage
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

  const handleSaveExpense = (
    expenseData: Omit<Expense, 'id'>,
    existingId?: string
  ) => {
    updateActiveTrip((trip) => {
      if (existingId) {
        return {
          ...trip,
          expenses: trip.expenses.map((e) =>
            e.id === existingId ? { ...expenseData, id: existingId } : e
          ),
        };
      }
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

  const handleDeleteExpense = (expenseId: string) => {
    updateActiveTrip((trip) => ({
      ...trip,
      expenses: trip.expenses.filter((e) => e.id !== expenseId),
    }));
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
          amountCents: transfer.amountCents,
          date: todayIso(),
        },
        ...trip.settlements,
      ],
    }));
  };

  const handleUndoSettlement = (settlementId: string) => {
    updateActiveTrip((trip) => ({
      ...trip,
      settlements: trip.settlements.filter((s) => s.id !== settlementId),
    }));
  };

  const handleChangeCurrency = (currency: CurrencyCode) => {
    updateActiveTrip((trip) => ({ ...trip, currency }));
  };

  const handleCreateTrip = (payload: {
    name: string;
    currency: CurrencyCode;
    travelerNames: string[];
  }) => {
    const newTrip: Trip = {
      id: `trip_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: payload.name,
      currency: payload.currency,
      travelers: payload.travelerNames.map((name, idx) =>
        createTraveler(name, idx, TRAVELER_PALETTE)
      ),
      expenses: [],
      settlements: [],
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
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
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
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          tripName={activeTrip.name}
          activeView={activeView}
          canAddExpense={activeTrip.travelers.length > 0}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenAddExpense={openAddExpenseModal}
        />

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {activeView === 'overview' && (
            <OverviewView
              trip={activeTrip}
              calc={calculation}
              onNavigate={setActiveView}
              onOpenAddExpense={openAddExpenseModal}
              onEditExpense={openEditExpenseModal}
              onRecordSettlement={handleRecordSettlement}
            />
          )}

          {activeView === 'receipts' && (
            <ReceiptsView
              trip={activeTrip}
              onOpenAddExpense={openAddExpenseModal}
              onEditExpense={openEditExpenseModal}
              onDeleteExpense={handleDeleteExpense}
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
            />
          )}
        </main>
      </div>

      <ExpenseModal
        open={expenseModalOpen}
        currency={activeTrip.currency}
        travelers={activeTrip.travelers}
        editingExpense={editingExpense}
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
    </div>
  );
}
