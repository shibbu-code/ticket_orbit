import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckSquare, Compass, MapPin, Plus, Square, UtensilsCrossed } from 'lucide-react';
import { servicesApi } from '../../api/endpoints';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';

export function TravelCompanionPage() {
  const [data, setData] = useState(null);
  const [newTitle, setNewTitle] = useState('');
  const [newTime, setNewTime] = useState('08:00');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await servicesApi.getTravelCompanion();
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleToggle = async (rem) => {
    try {
      const updated = await servicesApi.toggleReminder(rem._id, !rem.isCompleted);
      setData((prev) => ({
        ...prev,
        reminders: prev.reminders.map((r) => (r._id === updated._id ? updated : r)),
      }));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddReminder = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    try {
      const created = await servicesApi.createReminder({
        title: newTitle,
        reminderTime: newTime,
        category: 'CUSTOM',
      });
      setData((prev) => ({ ...prev, reminders: [created, ...(prev.reminders || [])] }));
      setNewTitle('');
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingState message="Assembling your Smart Travel Companion..." />;

  const primary = data?.primaryJourney;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="rounded-2xl bg-navy-900 p-6 sm:p-8 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-royal-300">
            <Compass className="h-4 w-4" />
            Smart Travel Companion
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">
            Unified Journey Assistant
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Brings together Part 1 tickets, Part 3 live platform/train status, and Part 4 budgets, meals, and checklists.
          </p>
        </div>
        <Link to="/services" className="btn-secondary bg-navy-800 border-navy-700 text-white hover:bg-navy-700 text-xs self-start">
          All Travel Services
        </Link>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left 7 cols: Upcoming Journey + Platform/Status + Navigation Tips */}
        <div className="lg:col-span-7 space-y-6">
          <div className="card-surface p-6 space-y-4">
            <h2 className="text-lg font-bold text-navy-900">Next Upcoming Journey</h2>
            {!primary ? (
              <p className="text-xs text-slate-500">No upcoming journeys found. Search trains to book a trip.</p>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold bg-navy-900 text-white px-2.5 py-0.5 rounded">
                      PNR {primary.booking.pnr}
                    </span>
                    <h3 className="text-lg font-extrabold text-navy-900 mt-1.5">
                      {primary.booking.train?.trainNumber} • {primary.booking.train?.name}
                    </h3>
                    <p className="text-xs text-slate-600">
                      {primary.booking.fromStationCode} ({primary.booking.departureTime}) →{' '}
                      {primary.booking.toStationCode} ({primary.booking.arrivalTime}) •{' '}
                      {primary.booking.journeyDate}
                    </p>
                  </div>
                  <StatusBadge status={primary.booking.status} />
                </div>

                {primary.liveStatus && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs flex flex-wrap justify-between gap-2">
                    <span>
                      Live Status: <strong>{primary.liveStatus.runningState}</strong> (+{primary.liveStatus.delayMinutes}m)
                    </span>
                    {primary.platformCoach?.platformInfo && (
                      <span>
                        Platform <strong>PF {primary.platformCoach.platformInfo.platformNumber}</strong> • Coach Seq:{' '}
                        {primary.platformCoach.platformInfo.coachSequence.join(' → ')}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="card-surface p-6 space-y-3">
            <h2 className="text-base font-bold text-navy-900 flex items-center gap-2">
              <MapPin className="h-4 w-4 text-royal-600" />
              Station Navigation &amp; Travel Tips
            </h2>
            <ul className="space-y-2 text-xs text-slate-700">
              {[...(data?.navigationTips || []), ...(data?.travelTips || [])].map((tip, i) => (
                <li key={i} className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5">
                  {tip}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right 5 cols: Checklist & Reminders + Budget + Food Orders */}
        <div className="lg:col-span-5 space-y-6">
          <div className="card-surface p-6 space-y-4">
            <h2 className="text-base font-bold text-navy-900">Journey Checklist &amp; Reminders</h2>
            <form onSubmit={handleAddReminder} className="flex gap-2">
              <input
                type="text"
                placeholder="Add reminder..."
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="input-field flex-1 text-xs"
              />
              <input
                type="time"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="input-field w-28 text-xs"
              />
              <button type="submit" className="btn-primary px-3 py-2 text-xs">
                <Plus className="h-4 w-4" />
              </button>
            </form>

            <div className="space-y-2">
              {(data?.reminders || []).map((rem) => (
                <button
                  key={rem._id}
                  type="button"
                  onClick={() => handleToggle(rem)}
                  className="w-full text-left rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 hover:bg-slate-50"
                >
                  <div className="flex items-center gap-2.5">
                    {rem.isCompleted ? (
                      <CheckSquare className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : (
                      <Square className="h-4 w-4 text-slate-400 shrink-0" />
                    )}
                    <span className={rem.isCompleted ? 'line-through text-slate-400' : 'font-semibold text-navy-900'}>
                      {rem.title}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500">{rem.reminderTime}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="card-surface p-6 space-y-3">
            <h2 className="text-base font-bold text-navy-900">Budget &amp; Meal Snapshot</h2>
            {data?.latestExpense ? (
              <div className="rounded-xl bg-royal-50 border border-royal-200 p-3.5 text-xs">
                <p className="font-bold text-navy-900">
                  {data.latestExpense.sourceCode} → {data.latestExpense.destinationCode} Budget Estimate
                </p>
                <p className="text-slate-700 mt-0.5 font-mono">
                  Est. ₹{data.latestExpense.totalEstimated} (₹{data.latestExpense.perPassengerShare}/person)
                </p>
              </div>
            ) : (
              <Link to="/services/expenses/calculator" className="text-xs font-bold text-royal-600 hover:underline block">
                + Create Travel Expense Estimate
              </Link>
            )}

            <div className="pt-2 border-t border-slate-100">
              <p className="text-xs font-bold text-slate-500 uppercase mb-2 flex items-center gap-1.5">
                <UtensilsCrossed className="h-3.5 w-3.5 text-royal-600" />
                Recent Food Orders ({data?.recentFoodOrders?.length || 0})
              </p>
              {(data?.recentFoodOrders || []).slice(0, 3).map((ord) => (
                <div key={ord._id} className="text-xs flex justify-between py-1 text-slate-700">
                  <span>{ord.orderNumber} ({ord.deliveryStationCode})</span>
                  <span className="font-bold">{ord.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
