import { useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { Trip, TripCalculation } from '../types/trip';
import { formatMoney, getInitials } from '../utils/format';
import { isTravelerReferenced } from '../utils/settlement';

interface TravelersViewProps {
  trip: Trip;
  calc: TripCalculation;
  onAddTraveler: (name: string) => void;
  onRenameTraveler: (travelerId: string, name: string) => void;
  onRemoveTraveler: (travelerId: string) => void;
}

export function TravelersView({
  trip,
  calc,
  onAddTraveler,
  onRenameTraveler,
  onRemoveTraveler,
}: TravelersViewProps) {
  const [newName, setNewName] = useState('');
  const [addError, setAddError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [editError, setEditError] = useState('');

  const balanceById = new Map(calc.balances.map((b) => [b.travelerId, b]));

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setAddError('Enter a traveler name.');
      return;
    }
    const exists = trip.travelers.some(
      (t) => t.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      setAddError('Someone with that name is already in this trip.');
      return;
    }
    onAddTraveler(trimmed);
    setNewName('');
    setAddError('');
  };

  const startEditing = (id: string, currentName: string) => {
    setEditingId(id);
    setEditValue(currentName);
    setEditError('');
  };

  const saveEdit = (id: string) => {
    const trimmed = editValue.trim();
    if (!trimmed) {
      setEditError('Name cannot be empty.');
      return;
    }
    const exists = trip.travelers.some(
      (t) => t.id !== id && t.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      setEditError('Another traveler already uses that name.');
      return;
    }
    onRenameTraveler(id, trimmed);
    setEditingId(null);
    setEditValue('');
    setEditError('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Travelers
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Add friends on the trip and inspect each person&apos;s paid total, fair
          share, and live net balance.
        </p>
      </div>

      {/* Add Traveler Form */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <form
          onSubmit={handleAddSubmit}
          className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
          noValidate
        >
          <div className="flex-1">
            <label
              htmlFor="new-traveler-name"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Add a friend to {trip.name}
            </label>
            <input
              id="new-traveler-name"
              type="text"
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                if (addError) setAddError('');
              }}
              placeholder="e.g. Priya Nair"
              aria-invalid={addError ? 'true' : undefined}
              aria-describedby={addError ? 'add-traveler-error' : undefined}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-blue-700 text-sm font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Traveler
          </button>
        </form>
        {addError && (
          <p
            id="add-traveler-error"
            role="alert"
            className="mt-2 text-xs text-red-700"
          >
            {addError}
          </p>
        )}
      </section>

      {/* Traveler Ledger */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Group roster ({trip.travelers.length})
          </h2>
          <span className="text-xs text-slate-500">
            Travelers with logged receipts cannot be removed until reassigned
          </span>
        </div>

        {trip.travelers.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            Add at least one traveler above to begin logging shared expenses.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-3 pl-6 pr-3 font-medium">Name</th>
                  <th className="py-3 px-3 font-medium text-right whitespace-nowrap">
                    Paid
                  </th>
                  <th className="py-3 px-3 font-medium text-right whitespace-nowrap">
                    Share
                  </th>
                  <th className="py-3 px-3 font-medium text-right whitespace-nowrap">
                    Net balance
                  </th>
                  <th className="py-3 pl-3 pr-6 font-medium text-right whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody
                data-testid="travelers-table-body"
                className="divide-y divide-slate-200 text-sm"
              >
                {trip.travelers.map((traveler) => {
                  const balance = balanceById.get(traveler.id);
                  const net = balance?.netBalanceMinor ?? 0;
                  const paid = balance?.receiptsPaidMinor ?? 0;
                  const share = balance?.totalShareMinor ?? 0;
                  const referenced = isTravelerReferenced(
                    traveler.id,
                    trip.expenses,
                    trip.settlements
                  );
                  const isEditing = editingId === traveler.id;

                  return (
                    <tr
                      key={traveler.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 pl-6 pr-3">
                        <div className="flex items-center gap-3">
                          <span
                            className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
                            style={{ backgroundColor: traveler.color }}
                            aria-hidden="true"
                          >
                            {getInitials(traveler.name)}
                          </span>

                          {isEditing ? (
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center gap-1.5">
                                <label
                                  htmlFor={`rename-${traveler.id}`}
                                  className="sr-only"
                                >
                                  Rename {traveler.name}
                                </label>
                                <input
                                  id={`rename-${traveler.id}`}
                                  type="text"
                                  value={editValue}
                                  onChange={(e) => setEditValue(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') saveEdit(traveler.id);
                                    if (e.key === 'Escape') setEditingId(null);
                                  }}
                                  autoFocus
                                  className="h-8 px-2.5 rounded-md border border-blue-700 text-sm text-slate-900 focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => saveEdit(traveler.id)}
                                  aria-label={`Save name for ${traveler.name}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-blue-700 text-white hover:bg-blue-800"
                                >
                                  <Check className="h-4 w-4" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  aria-label="Cancel rename"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-100"
                                >
                                  <X className="h-4 w-4" aria-hidden="true" />
                                </button>
                              </div>
                              {editError && (
                                <span role="alert" className="text-xs text-red-700">
                                  {editError}
                                </span>
                              )}
                            </div>
                          ) : (
                            <div>
                              <div className="font-medium text-slate-900">
                                {traveler.name}
                              </div>
                              <div className="text-xs text-slate-500">
                                {balance?.expenseCount ?? 0}{' '}
                                {(balance?.expenseCount ?? 0) === 1
                                  ? 'receipt'
                                  : 'receipts'}
                              </div>
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {formatMoney(paid, trip.currency)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {formatMoney(share, trip.currency)}
                      </td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <div
                          className={`font-mono font-semibold tabular-nums ${
                            net > 0
                              ? 'text-emerald-700'
                              : net < 0
                                ? 'text-red-700'
                                : 'text-slate-500'
                          }`}
                        >
                          {formatMoney(net, trip.currency, { signed: true })}
                        </div>
                        <div
                          className={`text-xs ${
                            net > 0
                              ? 'text-emerald-700'
                              : net < 0
                                ? 'text-red-700'
                                : 'text-slate-500'
                          }`}
                        >
                          {net > 0 ? 'Gets back' : net < 0 ? 'Owes' : 'Settled'}
                        </div>
                      </td>

                      <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEditing(traveler.id, traveler.name)}
                            aria-label={`Rename ${traveler.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveTraveler(traveler.id)}
                            disabled={referenced}
                            title={
                              referenced
                                ? 'Cannot remove a traveler who is part of existing receipts or settlements'
                                : `Remove ${traveler.name}`
                            }
                            aria-label={`Remove ${traveler.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-slate-400 disabled:cursor-not-allowed transition-colors"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
