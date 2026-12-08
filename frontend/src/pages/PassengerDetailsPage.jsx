import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpCircle, Plus, Trash2, Users } from 'lucide-react';
import { bookingsApi, paymentsApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useBookingFlow } from '../context/BookingFlowContext';
import { PaymentModal } from '../components/PaymentModal';
import { ErrorBanner } from '../components/ErrorBanner';

export function PassengerDetailsPage() {
  const { user } = useAuth();
  const { flow, resetFlow } = useBookingFlow();
  const navigate = useNavigate();

  const initialCount = Math.max(1, flow.selectedSeats?.length || 1);

  const [passengers, setPassengers] = useState(() =>
    Array.from({ length: initialCount }).map((_, idx) => ({
      name: idx === 0 && user?.fullName ? user.fullName : '',
      age: idx === 0 && user?.age ? String(user.age) : '28',
      gender: idx === 0 && user?.gender && user.gender !== 'PREFER_NOT_TO_SAY' ? user.gender : 'MALE',
      berthPreference: flow.selectedSeats?.[idx]?.berthType || user?.preferredBerth || 'ANY',
    }))
  );

  const [upgradeOptIn, setUpgradeOptIn] = useState(
    user?.preferences?.autoUpgradeOptIn !== false
  );
  const [draftBooking, setDraftBooking] = useState(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!flow.train) {
      navigate('/search');
    }
  }, [flow.train, navigate]);

  if (!flow.train) return null;

  const addPassenger = () => {
    if (passengers.length >= 6) return;
    setPassengers((prev) => [
      ...prev,
      { name: '', age: '25', gender: 'MALE', berthPreference: 'ANY' },
    ]);
  };

  const removePassenger = (idx) => {
    if (passengers.length <= 1) return;
    setPassengers((prev) => prev.filter((_, i) => i !== idx));
  };

  const updatePassenger = (idx, field, value) => {
    setPassengers((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, [field]: value } : p))
    );
  };

  const handleCreateDraft = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const requestedSeatIds = flow.waitlistMode
        ? []
        : (flow.selectedSeats || []).slice(0, passengers.length).map((s) => s._id);

      const booking = await bookingsApi.createDraft({
        trainId: flow.train._id,
        journeyDate: flow.journeyDate,
        fromCode: flow.fromCode,
        toCode: flow.toCode,
        coachClass: flow.coachClass,
        passengers: passengers.map((p) => ({
          ...p,
          age: Number(p.age),
        })),
        requestedSeatIds,
        bookingType: flow.bookingType,
        upgradeOptIn,
        groupBookingMeta: flow.groupBookingMeta || {},
      });
      setDraftBooking(booking);
      setPaymentModalOpen(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPayment = async ({ method, simulationScenario }) => {
    if (!draftBooking) return;
    setPaying(true);
    setError('');
    try {
      const idempotencyKey = `PAY-${draftBooking._id}-${Date.now()}`;
      const res = await paymentsApi.processPayment({
        bookingId: draftBooking._id,
        method,
        simulationScenario,
        idempotencyKey,
        strictRequestedSeats: false,
        allowWaitlist: true,
      });
      setPaymentModalOpen(false);
      resetFlow();
      navigate(`/booking/confirmation/${res.booking._id}`, {
        state: { payment: res.payment },
      });
    } catch (err) {
      setError(err.message);
      setPaymentModalOpen(false);
    } finally {
      setPaying(false);
    }
  };

  const estimatedTotal = (flow.farePerPassenger || 0) * passengers.length;

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="rounded-2xl bg-navy-900 p-6 text-white">
        <p className="text-xs font-bold uppercase tracking-wider text-royal-300">
          Step 2 of 3 • Passenger Manifest
        </p>
        <h1 className="text-2xl font-extrabold mt-1">
          {flow.train.trainNumber} {flow.train.name}
        </h1>
        <p className="text-xs text-slate-300 mt-1">
          {flow.fromCode} → {flow.toCode} • {flow.journeyDate} • Class {flow.coachClass}
          {flow.waitlistMode ? ' • Joining Intelligent Waiting List' : ''}
        </p>
      </div>

      <ErrorBanner message={error} />

      <form onSubmit={handleCreateDraft} className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-4">
          {passengers.map((p, idx) => (
            <div key={idx} className="card-surface p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-royal-600 text-xs font-bold text-white">
                    {idx + 1}
                  </span>
                  <h2 className="text-sm font-bold text-navy-900">
                    Passenger {idx + 1}
                    {flow.selectedSeats?.[idx] && !flow.waitlistMode && (
                      <span className="ml-2 text-xs font-semibold text-royal-600">
                        (Seat {flow.selectedSeats[idx].seatLabel})
                      </span>
                    )}
                  </h2>
                </div>
                {passengers.length > 1 && !flow.selectedSeats?.length && (
                  <button
                    type="button"
                    onClick={() => removePassenger(idx)}
                    className="text-xs font-semibold text-rose-600 hover:underline inline-flex items-center gap-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                )}
              </div>

              <div className="grid sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={p.name}
                    onChange={(e) => updatePassenger(idx, 'name', e.target.value)}
                    placeholder="Passenger full name"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Age
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={120}
                    value={p.age}
                    onChange={(e) => updatePassenger(idx, 'age', e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Gender
                  </label>
                  <select
                    value={p.gender}
                    onChange={(e) => updatePassenger(idx, 'gender', e.target.value)}
                    className="input-field"
                  >
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>
            </div>
          ))}

          {!flow.selectedSeats?.length && passengers.length < 6 && (
            <button
              type="button"
              onClick={addPassenger}
              className="btn-secondary w-full border-dashed"
            >
              <Plus className="h-4 w-4" />
              Add Another Passenger
            </button>
          )}

          {/* Smart Upgrade Preference */}
          <div className="card-surface p-5 flex items-start gap-3">
            <input
              id="upgrade-opt-in"
              type="checkbox"
              checked={upgradeOptIn}
              onChange={(e) => setUpgradeOptIn(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-royal-600 focus:ring-royal-500"
            />
            <label htmlFor="upgrade-opt-in" className="cursor-pointer">
              <span className="flex items-center gap-1.5 text-sm font-bold text-navy-900">
                <ArrowUpCircle className="h-4 w-4 text-royal-600" />
                Enable Smart Seat Upgrade Monitoring
              </span>
              <span className="block text-xs text-slate-600 mt-0.5">
                Automatically monitor higher coach classes across your exact segment and notify you of discounted upgrade offers.
              </span>
            </label>
          </div>
        </div>

        {/* Summary Card */}
        <div className="lg:col-span-4">
          <div className="card-surface p-6 sticky top-24 space-y-4">
            <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2">
              <Users className="h-5 w-5 text-royal-600" />
              Fare Summary
            </h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Passengers</span>
                <span className="font-bold text-navy-900">{passengers.length}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Fare / Passenger</span>
                <span className="font-mono font-bold text-navy-900">₹{flow.farePerPassenger}</span>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-extrabold text-navy-900">
                <span>Total Payable</span>
                <span className="font-mono">₹{estimatedTotal}</span>
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
              {submitting ? 'Creating Reservation...' : 'Proceed to Payment'}
            </button>
          </div>
        </div>
      </form>

      <PaymentModal
        isOpen={paymentModalOpen}
        amount={draftBooking?.totalFare || estimatedTotal}
        pnr={draftBooking?.pnr || ''}
        loading={paying}
        onClose={() => setPaymentModalOpen(false)}
        onConfirmPayment={handleConfirmPayment}
      />
    </div>
  );
}
