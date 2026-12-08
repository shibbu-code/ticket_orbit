import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Compass,
  GitBranch,
  MapPin,
  Navigation,
  QrCode,
  Radio,
  ArrowRight,
} from 'lucide-react';
import { bookingsApi, journeyApi } from '../../api/endpoints';
import { StatusBadge } from '../../components/StatusBadge';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';

export function JourneyDashboardPage() {
  const [bookings, setBookings] = useState([]);
  const [connections, setConnections] = useState([]);
  const [interruptions, setInterruptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const [bList, cList, iList] = await Promise.all([
          bookingsApi.listMyBookings(),
          journeyApi.listConnections(),
          journeyApi.listInterruptions(),
        ]);
        setBookings(bList.filter((b) => ['CONFIRMED', 'WAITING'].includes(b.status)));
        setConnections(cList);
        setInterruptions(iList);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) return <LoadingState message="Loading Real-Time Journey Management Hub..." />;

  const modules = [
    {
      to: '/journey/live-status',
      title: 'Live Train Status & Delays',
      desc: 'Simulated running status, scheduled vs estimated times, and delay alerts.',
      icon: Radio,
      color: 'bg-royal-50 text-royal-600',
    },
    {
      to: '/journey/connections',
      title: 'Connecting Journey Protection',
      desc: 'Monitor transfer windows, calculate risk levels, and view backup trains.',
      icon: GitBranch,
      color: 'bg-amber-50 text-amber-600',
    },
    {
      to: '/journey/platform-coach',
      title: 'Platform & Coach Finder',
      desc: 'Visual rake coach sequence with highlighted coach & berth details.',
      icon: MapPin,
      color: 'bg-emerald-50 text-emerald-600',
    },
    {
      to: '/journey/occupancy',
      title: 'Train Occupancy Dashboard',
      desc: 'Real-time Part 1 seat inventory, coach utilization, and Socket.IO updates.',
      icon: BarChart3,
      color: 'bg-navy-900 text-white',
    },
    {
      to: '/journey/interruptions',
      title: 'Journey Interruption Alerts',
      desc: 'Disruption notices, reasons, and non-destructive recovery options.',
      icon: AlertTriangle,
      color: 'bg-rose-50 text-rose-600',
    },
    {
      to: '/journey/alternatives',
      title: 'Alternative Train Suggestions',
      desc: 'Compare earliest departure, shortest duration, fewest stops, and fare.',
      icon: Compass,
      color: 'bg-royal-50 text-royal-700',
    },
    {
      to: '/journey/timeline',
      title: 'My Journey Timeline',
      desc: 'Stop-by-stop live progression for your booked railway journeys.',
      icon: Activity,
      color: 'bg-slate-100 text-navy-900',
    },
    {
      to: '/notifications',
      title: 'Notification Center',
      desc: 'Full history of delay, platform, connection, and boarding alerts.',
      icon: Bell,
      color: 'bg-amber-50 text-amber-700',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="rounded-2xl bg-navy-900 p-6 sm:p-8 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-royal-600/30 border border-royal-400/40 px-3 py-1 text-xs font-bold text-royal-200 mb-2">
            <Navigation className="h-3.5 w-3.5" />
            Part 3: Real-Time Journey Management System
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">
            Live Travel Control &amp; Passenger Protection
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Monitor live delays, coach sequences, QR boarding passes, connecting trains, and disruption alerts.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl bg-navy-800 border border-navy-700 px-4 py-2.5">
            <p className="text-[11px] text-slate-400">Active Trips</p>
            <p className="text-xl font-extrabold font-mono">{bookings.length}</p>
          </div>
          <div className="rounded-xl bg-navy-800 border border-navy-700 px-4 py-2.5">
            <p className="text-[11px] text-slate-400">Connections</p>
            <p className="text-xl font-extrabold font-mono text-amber-400">{connections.length}</p>
          </div>
          <div className="rounded-xl bg-navy-800 border border-navy-700 px-4 py-2.5">
            <p className="text-[11px] text-slate-400">Disruptions</p>
            <p className="text-xl font-extrabold font-mono text-rose-400">{interruptions.length}</p>
          </div>
        </div>
      </div>

      <ErrorBanner message={error} />

      {/* Modules Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {modules.map((m) => {
          const Icon = m.icon;
          return (
            <Link
              key={m.to}
              to={m.to}
              className="card-surface p-5 hover:shadow-elevated hover:border-royal-300 transition-all flex flex-col justify-between"
            >
              <div>
                <div className={`inline-flex rounded-xl p-2.5 mb-3 ${m.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-sm font-bold text-navy-900">{m.title}</h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{m.desc}</p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-royal-600 mt-4">
                Open Module <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          );
        })}
      </div>

      {/* Active Bookings Quick Journey Links */}
      <div className="card-surface p-6 space-y-4">
        <h2 className="text-lg font-bold text-navy-900">Your Active Journeys</h2>
        {bookings.length === 0 ? (
          <p className="text-xs text-slate-500">No active confirmed or waitlisted journeys right now.</p>
        ) : (
          <div className="space-y-3">
            {bookings.map((b) => (
              <div
                key={b._id}
                className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold bg-navy-900 text-white px-2 py-0.5 rounded">
                      {b.pnr}
                    </span>
                    <span className="text-sm font-bold text-navy-900">
                      {b.train?.trainNumber} • {b.train?.name}
                    </span>
                    <StatusBadge status={b.status} />
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    {b.fromStationCode} ({b.departureTime}) → {b.toStationCode} ({b.arrivalTime}) • {b.journeyDate}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Link
                    to={`/journey/timeline/${b._id}`}
                    className="btn-secondary py-1.5 text-xs"
                  >
                    Timeline
                  </Link>
                  <Link
                    to={`/journey/platform-coach?trainId=${b.train?._id}&stationCode=${b.fromStationCode}&bookingId=${b._id}`}
                    className="btn-secondary py-1.5 text-xs"
                  >
                    Coach Finder
                  </Link>
                  {b.status === 'CONFIRMED' && (
                    <Link
                      to={`/journey/boarding-pass/${b._id}`}
                      className="btn-primary py-1.5 text-xs"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      QR Boarding Pass
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
