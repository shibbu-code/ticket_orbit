import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Ticket,
  CheckCircle2,
  Clock,
  Calendar,
  Search,
  Bell,
  ArrowRight,
  Users,
  ArrowUpCircle,
  BrainCircuit,
} from 'lucide-react';
import { aiApi, bookingsApi, trainsApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingState } from '../components/LoadingState';
import { ErrorBanner } from '../components/ErrorBanner';

function tomorrowDate() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function DashboardPage() {
  const { user } = useAuth();
  const { notifications } = useSocket();
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState(null);
  const [stations, setStations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [quickFrom, setQuickFrom] = useState('BPL');
  const [quickTo, setQuickTo] = useState('NGP');
  const [quickDate, setQuickDate] = useState(tomorrowDate());
  const [aiRecs, setAiRecs] = useState([]);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [dash, stList] = await Promise.all([
        bookingsApi.getDashboard(),
        trainsApi.listStations(),
      ]);
      setDashboard(dash);
      setStations(stList);
      aiApi
        .getRecommendations({
          sourceStation: 'BPL',
          destinationStation: 'R',
          journeyDate: tomorrowDate(),
          budget: 2000,
        })
        .then((res) => setAiRecs(res.recommendedTrains?.slice(0, 3) || []))
        .catch(() => {});
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading) return <LoadingState message="Loading your Ticket Orbit dashboard..." />;

  const stats = dashboard?.stats || {
    totalBookings: 0,
    confirmedCount: 0,
    waitingCount: 0,
    upcomingCount: 0,
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Welcome Banner */}
      <div className="rounded-2xl bg-navy-900 p-6 sm:p-8 text-white flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-card">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-royal-300">
            Passenger Command Center
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">
            Welcome back, {user?.fullName}
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Monitor upcoming journeys, real-time waitlist promotions, and smart class upgrades.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link to="/group-booking" className="btn-secondary bg-navy-800 border-navy-700 text-white hover:bg-navy-700">
            <Users className="h-4 w-4 text-royal-300" />
            Group Booking
          </Link>
          <Link to="/seat-upgrade" className="btn-primary">
            <ArrowUpCircle className="h-4 w-4" />
            Seat Upgrades
          </Link>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={loadData} />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Bookings', value: stats.totalBookings, icon: Ticket, color: 'text-royal-600 bg-royal-50' },
          { label: 'Confirmed Tickets', value: stats.confirmedCount, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
          { label: 'Waiting-List Tickets', value: stats.waitingCount, icon: Clock, color: 'text-amber-600 bg-amber-50' },
          { label: 'Upcoming Journeys', value: stats.upcomingCount, icon: Calendar, color: 'text-navy-900 bg-slate-100' },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="card-surface p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500">{kpi.label}</p>
                <p className="text-2xl sm:text-3xl font-extrabold text-navy-900 mt-1">{kpi.value}</p>
              </div>
              <div className={`rounded-xl p-3 ${kpi.color}`}>
                <Icon className="h-6 w-6" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left 8 cols: Quick Search + Upcoming Journeys + Recent Activity */}
        <div className="lg:col-span-8 space-y-6">
          {/* Quick Train Search */}
          <div className="card-surface p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Search className="h-5 w-5 text-royal-600" />
                <h2 className="text-lg font-bold text-navy-900">Quick Train Search</h2>
              </div>
              <Link to="/search" className="text-xs font-semibold text-royal-600 hover:underline">
                Advanced Search
              </Link>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                navigate(`/results?from=${quickFrom}&to=${quickTo}&date=${quickDate}`);
              }}
              className="grid sm:grid-cols-4 gap-3"
            >
              <select
                value={quickFrom}
                onChange={(e) => setQuickFrom(e.target.value)}
                className="input-field"
              >
                {stations.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
              <select
                value={quickTo}
                onChange={(e) => setQuickTo(e.target.value)}
                className="input-field"
              >
                {stations.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={quickDate}
                onChange={(e) => setQuickDate(e.target.value)}
                className="input-field"
                required
              />
              <button type="submit" className="btn-primary">
                Search
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>

          {/* Upcoming Journeys */}
          <div className="card-surface p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-navy-900">Upcoming Journeys</h2>
              <Link to="/bookings" className="text-xs font-semibold text-royal-600 hover:underline">
                View All Bookings
              </Link>
            </div>

            {dashboard?.upcomingJourneys?.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">
                <p className="text-sm text-slate-600">No upcoming journeys scheduled yet.</p>
                <Link to="/search" className="btn-primary mt-3 inline-flex">
                  Book Your First Trip
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {dashboard?.upcomingJourneys?.map((b) => (
                  <Link
                    key={b._id}
                    to={`/bookings/${b._id}`}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 hover:border-royal-300 hover:bg-slate-50/70 transition"
                  >
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-mono text-xs font-bold bg-navy-900 text-white px-2 py-0.5 rounded">
                          {b.pnr}
                        </span>
                        <span className="text-sm font-bold text-navy-900">
                          {b.train?.trainNumber} • {b.train?.name}
                        </span>
                        <StatusBadge status={b.status} />
                      </div>
                      <p className="text-xs text-slate-600 mt-1.5">
                        {b.fromStationCode} ({b.departureTime}) → {b.toStationCode} ({b.arrivalTime}) •{' '}
                        <strong>{b.journeyDate}</strong> • Class {b.coachClass}
                      </p>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-xs font-semibold text-slate-500">
                        Seats: {b.passengers.map((p) => p.assignedSeatLabel || 'WL').join(', ')}
                      </p>
                      <p className="text-sm font-bold text-navy-900 font-mono">₹{b.totalFare}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Recent Booking Activity */}
          <div className="card-surface p-6">
            <h2 className="text-lg font-bold text-navy-900 mb-4">Recent Booking Activity</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2.5 pr-3">PNR</th>
                    <th className="py-2.5 pr-3">Route</th>
                    <th className="py-2.5 pr-3">Date</th>
                    <th className="py-2.5 pr-3">Type</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Fare</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dashboard?.recentActivity?.map((b) => (
                    <tr key={b._id} className="hover:bg-slate-50">
                      <td className="py-3 pr-3 font-mono font-bold text-royal-600">
                        <Link to={`/bookings/${b._id}`} className="hover:underline">
                          {b.pnr}
                        </Link>
                      </td>
                      <td className="py-3 pr-3 font-semibold text-navy-900">
                        {b.fromStationCode} → {b.toStationCode}
                      </td>
                      <td className="py-3 pr-3 text-slate-600">{b.journeyDate}</td>
                      <td className="py-3 pr-3 text-slate-600">{b.bookingType}</td>
                      <td className="py-3 pr-3">
                        <StatusBadge status={b.status} />
                      </td>
                      <td className="py-3 text-right font-mono font-bold">₹{b.totalFare}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right 4 cols: Live Notifications & Quick Links */}
        <div className="lg:col-span-4 space-y-6">
          <div className="card-surface p-6">
            <div className="flex items-center gap-2 mb-4">
              <Bell className="h-5 w-5 text-royal-600" />
              <h2 className="text-lg font-bold text-navy-900">Recent Notifications</h2>
            </div>
            <div className="space-y-3">
              {notifications.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  Notifications for bookings, waitlist promotions, and upgrades appear here in real time.
                </p>
              ) : (
                notifications.slice(0, 6).map((n) => (
                  <div
                    key={n._id}
                    className={`rounded-xl border p-3 ${
                      n.isRead ? 'border-slate-200 bg-white' : 'border-royal-200 bg-royal-50/50'
                    }`}
                  >
                    <p className="text-xs font-bold text-navy-900">{n.title}</p>
                    <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card-surface p-6 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BrainCircuit className="h-5 w-5 text-royal-600" />
                <h2 className="text-base font-bold text-navy-900">AI Travel Recommendations</h2>
              </div>
              <Link to="/ai-insights" className="text-xs font-semibold text-royal-600 hover:underline">
                AI Hub
              </Link>
            </div>
            {aiRecs.length === 0 ? (
              <p className="text-xs text-slate-500">
                Explore personalized AI route &amp; confirmation insights in the AI Hub.
              </p>
            ) : (
              <div className="space-y-2.5">
                {aiRecs.map((rec) => (
                  <Link
                    key={`${rec.trainId}_${rec.coachClass}`}
                    to={`/trains/${rec.trainId}/seats?from=BPL&to=R&date=${tomorrowDate()}&class=${rec.coachClass}`}
                    className="block rounded-xl border border-slate-200 p-3 hover:border-royal-300 hover:bg-royal-50/40 transition"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-navy-900">
                        {rec.trainNumber} • Class {rec.coachClass}
                      </span>
                      <span className="font-mono font-bold text-royal-700">₹{rec.fare}</span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1">{rec.explanation}</p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="card-surface p-6 bg-gradient-to-br from-navy-900 to-navy-800 text-white">
            <h3 className="text-base font-bold">Dynamic Mid-Journey Demo</h3>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              Test how Ticket Orbit frees up the middle leg <strong>Itarsi (ET) → Nagpur (NGP)</strong> on seats already reserved for Bhopal→Itarsi and Nagpur→Raipur.
            </p>
            <Link
              to={`/results?from=ET&to=NGP&date=${tomorrowDate()}`}
              className="btn-primary w-full mt-4 text-xs"
            >
              Inspect ET → NGP Availability
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
