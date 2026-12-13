import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { TRIP_COVER_ASSET } from '../data/photoAssets';
import type { CurrencyCode } from '../types/trip';
import { CURRENCY_META } from '../utils/format';
import { parseTravelerNames } from '../utils/settlement';
import { ResilientPhoto } from './ResilientPhoto';

interface NewTripModalProps {
  open: boolean;
  onClose: () => void;
  onCreateTrip: (payload: {
    name: string;
    currency: CurrencyCode;
    travelerNames: string[];
    coverPhotoUrl?: string;
  }) => void;
}

export function NewTripModal({
  open,
  onClose,
  onCreateTrip,
}: NewTripModalProps) {
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [friendsInput, setFriendsInput] = useState('');
  const [useCoverPhoto, setUseCoverPhoto] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setName('');
    setCurrency('USD');
    setFriendsInput('');
    setUseCoverPhoto(true);
    setError('');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Enter a trip name.');
      return;
    }

    const travelerNames = parseTravelerNames(friendsInput);
    if (travelerNames.length < 2) {
      setError('Enter at least two friends separated by commas.');
      return;
    }

    onCreateTrip({
      name: trimmedName,
      currency,
      travelerNames,
      coverPhotoUrl: useCoverPhoto ? TRIP_COVER_ASSET.src : undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-trip-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/45"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2
            id="new-trip-modal-title"
            className="text-lg font-semibold text-slate-900"
          >
            Create a new trip
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new trip modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="px-6 py-5 space-y-4">
          <div>
            <label
              htmlFor="new-trip-name"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Trip name
            </label>
            <input
              id="new-trip-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g. Tahoe Ski Weekend"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <div>
            <label
              htmlFor="new-trip-currency"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Currency
            </label>
            <select
              id="new-trip-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            >
              {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
                <option key={code} value={code}>
                  {CURRENCY_META[code].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="new-trip-friends"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Friends on the trip (comma-separated)
            </label>
            <textarea
              id="new-trip-friends"
              rows={3}
              value={friendsInput}
              onChange={(e) => {
                setFriendsInput(e.target.value);
                if (error) setError('');
              }}
              placeholder="Alex, Jordan, Sam, Riley"
              className="w-full p-3 rounded-lg border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <label
              htmlFor="new-trip-cover"
              className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer select-none"
            >
              <input
                id="new-trip-cover"
                type="checkbox"
                checked={useCoverPhoto}
                onChange={(e) => setUseCoverPhoto(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
              />
              <span>Include trip cover photo</span>
            </label>
            {useCoverPhoto && (
              <ResilientPhoto
                src={TRIP_COVER_ASSET.src}
                alt={TRIP_COVER_ASSET.alt}
                className="h-9 w-16 rounded-md object-cover border border-slate-200 shrink-0"
              />
            )}
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-700">
              {error}
            </p>
          )}

          <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 px-5 rounded-lg bg-blue-700 text-sm font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap"
            >
              Create Trip
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
