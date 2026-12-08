import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpCircle, CheckCircle2, Sparkles, XCircle } from 'lucide-react';
import { upgradesApi } from '../api/endpoints';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingState } from '../components/LoadingState';
import { ErrorBanner } from '../components/ErrorBanner';

export function SeatUpgradePage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadUpgrades = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await upgradesApi.getMyUpgrades();
      setBookings(list);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUpgrades();
  }, []);

  const toggleOptIn = async (booking) => {
    setBusyId(booking._id);
    setError('');
    setNotice('');
    try {
      await upgradesApi.setPreference(booking._id, {
        optedIn: !booking.upgradePreference?.optedIn,
      });
      await loadUpgrades();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  };

  const respondOffer = async (bookingId, action) => {
    setBusyId(bookingId);
    setError('');
    setNotice('');
    try {
      const res = await upgradesApi.respondOffer(bookingId, action);
      setNotice(
        action === 'ACCEPT'
          ? `Upgrade confirmed! PNR ${res.booking.pnr} moved to ${res.booking.coachClass}.`
          : 'Upgrade offer declined.'
      );
      await loadUpgrades();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold text-navy-900">Smart Seat Upgrade Center</h1>
        <p className="text-sm text-slate-600 mt-1">
          Register upgrade preferences, monitor higher-class segment availability, and confirm discounted upgrades atomically.
        </p>
      </div>

      <ErrorBanner message={error} onRetry={loadUpgrades} />

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <LoadingState message="Scanning higher-class availability for your confirmed bookings..." />
      ) : bookings.length === 0 ? (
        <div className="card-surface p-12 text-center space-y-3">
          <ArrowUpCircle className="h-10 w-10 text-royal-600 mx-auto" />
          <p className="text-base font-bold text-navy-900">No confirmed tickets eligible for upgrades</p>
          <Link to="/search" className="btn-primary inline-flex">
            Book a Journey
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => {
            const pref = b.upgradePreference || {};
            const offer = pref.pendingOffer;
            const hasOffer = pref.status === 'OFFER_AVAILABLE' && offer?.toClass;

            return (
              <div key={b._id} className="card-surface p-6 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="font-mono text-xs font-bold bg-navy-900 text-white px-2.5 py-0.5 rounded">
                        {b.pnr}
                      </span>
                      <span className="text-base font-bold text-navy-900">
                        {b.train?.trainNumber} • {b.train?.name}
                      </span>
                      <StatusBadge status={pref.status === 'NONE' ? 'CONFIRMED' : pref.status} />
                    </div>
                    <p className="text-sm text-slate-600 mt-1">
                      {b.fromStationCode} → {b.toStationCode} • {b.journeyDate} • Current Class:{' '}
                      <strong>{b.coachClass}</strong> ({b.passengers.map((p) => p.assignedSeatLabel).join(', ')})
                    </p>
                  </div>

                  {b.possibleHigherClasses?.length > 0 && pref.status !== 'UPGRADED' && (
                    <button
                      type="button"
                      disabled={busyId === b._id}
                      onClick={() => toggleOptIn(b)}
                      className="btn-secondary text-xs self-start"
                    >
                      {pref.optedIn ? 'Pause Monitoring' : 'Enable Auto-Monitor'}
                    </button>
                  )}
                </div>

                {hasOffer && (
                  <div className="rounded-2xl border-2 border-royal-400 bg-royal-50/70 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-royal-700">
                        <Sparkles className="h-4 w-4" />
                        Smart Upgrade Offer ({offer.fromClass} → {offer.toClass})
                      </div>
                      <p className="text-sm font-bold text-navy-900">
                        New Seat(s): {offer.newSeatLabels?.join(', ')} in Coach {offer.newCoachCode}
                      </p>
                      <p className="text-xs text-slate-600">
                        25% Smart Upgrade Discount applied • Extra Fare:{' '}
                        <strong className="font-mono text-navy-900">₹{offer.additionalFare}</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        disabled={busyId === b._id}
                        onClick={() => respondOffer(b._id, 'DECLINE')}
                        className="btn-secondary text-xs py-2"
                      >
                        <XCircle className="h-4 w-4 text-rose-500" />
                        Decline
                      </button>
                      <button
                        type="button"
                        disabled={busyId === b._id}
                        onClick={() => respondOffer(b._id, 'ACCEPT')}
                        className="btn-primary text-xs py-2"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Confirm Upgrade
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
