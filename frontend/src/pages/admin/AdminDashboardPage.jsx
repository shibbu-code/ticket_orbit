import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertOctagon,
  CheckCircle2,
  Clock,
  DollarSign,
  FileWarning,
  Navigation,
  Ticket,
  TrainFront,
  Users,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { adminApi } from '../../api/endpoints';
import { AdminLayout } from '../../components/AdminLayout';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';

export function AdminDashboardPage() {
  const [range, setRange] = useState('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const [summary, setSummary] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAll = async (r = range) => {
    setLoading(true);
    setError('');
    try {
      const params =
        r === 'custom' && customFrom
          ? { range: 'custom', from: customFrom, to: customTo }
          : { range: r };
      const [sum, ana] = await Promise.all([
        adminApi.getDashboard(params),
        adminApi.getDashboardAnalytics(params),
      ]);
      setSummary(sum);
      setAnalytics(ana);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll(range);
  }, []);

  const k = summary?.kpis || {};
  const kpiCards = [
    { label: 'Registered Passengers', value: k.totalPassengers ?? 0, icon: Users, cls: 'bg-royal-50 text-royal-600' },
    { label: 'Active Trains', value: k.totalTrains ?? 0, icon: TrainFront, cls: 'bg-navy-900 text-white' },
    { label: 'Total Bookings', value: k.totalBookings ?? 0, icon: Ticket, cls: 'bg-royal-50 text-royal-700' },
    { label: 'Confirmed Bookings', value: k.confirmedBookings ?? 0, icon: CheckCircle2, cls: 'bg-emerald-50 text-emerald-600' },
    { label: 'Waiting-List Bookings', value: k.waitingBookings ?? 0, icon: Clock, cls: 'bg-amber-50 text-amber-600' },
    { label: 'Cancelled Bookings', value: k.cancelledBookings ?? 0, icon: XCircle, cls: 'bg-rose-50 text-rose-600' },
    { label: 'Active Journeys', value: k.activeJourneys ?? 0, icon: Navigation, cls: 'bg-royal-50 text-royal-600' },
    { label: 'Total Complaints', value: k.totalComplaints ?? 0, icon: FileWarning, cls: 'bg-amber-50 text-amber-700' },
    { label: 'Pending Complaints', value: k.pendingComplaints ?? 0, icon: Activity, cls: 'bg-rose-50 text-rose-700' },
    { label: 'Active Food Orders', value: k.activeFoodOrders ?? 0, icon: UtensilsCrossed, cls: 'bg-emerald-50 text-emerald-700' },
    { label: 'Assistance Requests', value: k.assistanceRequests ?? 0, icon: AlertOctagon, cls: 'bg-amber-50 text-amber-600' },
    {
      label: 'Simulated Txns (₹)',
      value: `₹${(k.totalSimulatedTransactions ?? 0).toLocaleString()}`,
      icon: DollarSign,
      cls: 'bg-navy-900 text-white',
    },
  ];

  return (
    <AdminLayout>
      <div className="rounded-2xl bg-navy-900 p-6 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-royal-300">
            Unified Executive Console (Parts 1–5)
          </p>
          <h1 className="text-2xl font-extrabold mt-1">Ticket Orbit Admin Dashboard</h1>
          <p className="text-xs text-slate-300 mt-1">
            Live MongoDB metrics across Reservations, AI Insights, Real-Time Operations, and Travel Services.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            ['today', 'Today'],
            ['7d', '7 Days'],
            ['30d', '30 Days'],
            ['90d', '90 Days'],
            ['custom', 'Custom'],
          ].map(([val, lbl]) => (
            <button
              key={val}
              type="button"
              onClick={() => {
                setRange(val);
                if (val !== 'custom') loadAll(val);
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                range === val ? 'bg-royal-600 text-white' : 'bg-navy-800 text-slate-300 hover:bg-navy-700'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {range === 'custom' && (
        <div className="card-surface p-4 flex flex-wrap gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold text-slate-500">From</label>
            <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="input-field text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500">To</label>
            <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="input-field text-xs" />
          </div>
          <button type="button" onClick={() => loadAll('custom')} className="btn-primary py-2 text-xs">
            Apply Range
          </button>
        </div>
      )}

      <ErrorBanner message={error} onRetry={() => loadAll(range)} />

      {loading ? (
        <LoadingState message="Aggregating live platform metrics..." />
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
            {kpiCards.map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.label} className="card-surface p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500">{card.label}</p>
                    <p className="text-xl sm:text-2xl font-extrabold font-mono text-navy-900 mt-1">
                      {card.value}
                    </p>
                  </div>
                  <div className={`rounded-xl p-2.5 ${card.cls}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="card-surface p-5 space-y-3">
              <h2 className="text-sm font-bold text-navy-900">Booking Activity Trend</h2>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics?.bookingActivity || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                    <Tooltip />
                    <Legend />
                    <Area type="monotone" dataKey="confirmed" name="Confirmed" stroke="#10B981" fill="#D1FAE5" />
                    <Area type="monotone" dataKey="waiting" name="Waiting" stroke="#F59E0B" fill="#FEF3C7" />
                    <Area type="monotone" dataKey="cancelled" name="Cancelled" stroke="#E11D48" fill="#FFE4E6" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card-surface p-5 space-y-3">
              <h2 className="text-sm font-bold text-navy-900">Simulated Gross Volume vs Platform Margin</h2>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics?.revenueOverview || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="simulatedGross" name="Simulated Gross (₹)" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="estimatedPlatformFee" name="Est. 5% Margin (₹)" fill="#10B981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card-surface p-5 space-y-3">
              <h2 className="text-sm font-bold text-navy-900">Passenger Registration Growth</h2>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics?.passengerGrowth || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                    <Tooltip />
                    <Line type="monotone" dataKey="passengers" name="New Passengers" stroke="#0A192F" strokeWidth={2.5} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card-surface p-5 space-y-3">
              <h2 className="text-sm font-bold text-navy-900">Complaint Status Breakdown &amp; Network Occupancy</h2>
              <div className="h-36 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics?.complaintStatusChart || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="status" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count" name="Complaints" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5 text-xs flex justify-between">
                <span>Network Seats: <strong>{analytics?.occupancyOverview?.totalSeatsAcrossNetwork || 0}</strong></span>
                <span>Active Allocations: <strong>{analytics?.occupancyOverview?.activeSegmentAllocations || 0}</strong></span>
                <span>Utilization: <strong className="text-royal-700">{analytics?.occupancyOverview?.networkUtilizationPct || 0}%</strong></span>
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 card-surface p-5 space-y-3">
              <h2 className="text-sm font-bold text-navy-900">Pending Administrative Tasks</h2>
              <div className="space-y-2">
                {(summary?.pendingTasks || []).map((t) => (
                  <Link
                    key={t.label}
                    to={t.link}
                    className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-2.5 text-xs hover:bg-slate-50"
                  >
                    <span className="font-semibold text-navy-900">{t.label}</span>
                    <span className="font-mono font-bold rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5">
                      {t.count}
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 card-surface p-5 space-y-3">
              <h2 className="text-sm font-bold text-navy-900">Recent Platform Activity</h2>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {(summary?.recentActivities || []).map((act, i) => (
                  <div key={i} className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2 text-xs flex justify-between gap-2">
                    <div>
                      <span className="font-bold text-navy-900">{act.title}</span>
                      <span className="text-slate-600 ml-2">{act.detail}</span>
                    </div>
                    <span className="text-slate-400 shrink-0">{new Date(act.timestamp).toLocaleTimeString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </AdminLayout>
  );
}
