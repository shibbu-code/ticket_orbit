import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Layers,
  ShieldCheck,
  Sparkles,
  TrainFront,
  Users,
  ArrowUpCircle,
} from 'lucide-react';
import { trainsApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';

function tomorrowDate() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function LandingPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [stations, setStations] = useState([]);
  const [from, setFrom] = useState('BPL');
  const [to, setTo] = useState('NGP');
  const [date, setDate] = useState(tomorrowDate());

  useEffect(() => {
    trainsApi.listStations().then(setStations).catch(() => {});
  }, []);

  const handleQuickSearch = (e) => {
    e.preventDefault();
    navigate(`/results?from=${from}&to=${to}&date=${date}`);
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-navy-900 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(37,99,235,0.28),_transparent_55%)]" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-royal-400/30 bg-royal-600/20 px-3.5 py-1.5 text-xs font-semibold text-royal-200">
                <Sparkles className="h-3.5 w-3.5 text-royal-300" />
                Part 1: Smart Booking &amp; Dynamic Seat Management
              </div>
              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.12]">
                Beyond Ticket Booking,{' '}
                <span className="text-royal-400">Towards Intelligent Railway Travel.</span>
              </h1>
              <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
                Ticket Orbit eliminates wasted railway capacity with{' '}
                <strong className="text-white">Dynamic Seat Reallocation</strong> — allowing one physical berth to serve multiple non-overlapping journey segments safely via atomic database locks.
              </p>

              {/* Dynamic Example Strip */}
              <div className="rounded-2xl border border-navy-700 bg-navy-800/70 p-4 backdrop-blur-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-royal-300 mb-3">
                  Live Segment Reuse Example • Same Physical Seat B1-1
                </p>
                <div className="grid sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-xl bg-navy-900/90 border border-emerald-500/40 p-3">
                    <span className="text-[10px] font-bold text-emerald-400">SEGMENT 1 [0→1]</span>
                    <p className="font-bold text-white mt-0.5">Bhopal → Itarsi</p>
                    <p className="text-slate-400 mt-0.5">Passenger A • Confirmed</p>
                  </div>
                  <div className="rounded-xl bg-navy-900/90 border border-royal-400/50 p-3">
                    <span className="text-[10px] font-bold text-royal-300">SEGMENT 2 [1→2]</span>
                    <p className="font-bold text-white mt-0.5">Itarsi → Nagpur</p>
                    <p className="text-slate-400 mt-0.5">Passenger B • Mid-Journey</p>
                  </div>
                  <div className="rounded-xl bg-navy-900/90 border border-emerald-500/40 p-3">
                    <span className="text-[10px] font-bold text-emerald-400">SEGMENT 3 [2→3]</span>
                    <p className="font-bold text-white mt-0.5">Nagpur → Raipur</p>
                    <p className="text-slate-400 mt-0.5">Passenger C • Confirmed</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  to={isAuthenticated ? '/dashboard' : '/register'}
                  className="btn-primary px-6 py-3 text-sm"
                >
                  {isAuthenticated ? 'Go to Dashboard' : 'Start Booking Free'}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/search"
                  className="inline-flex items-center gap-2 rounded-xl border border-navy-600 bg-navy-800 px-5 py-3 text-sm font-semibold text-white hover:bg-navy-700"
                >
                  Explore Mid-Journey Trains
                </Link>
              </div>
            </motion.div>

            {/* Quick Search Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.1 }}
              className="lg:col-span-5"
            >
              <div className="rounded-2xl bg-white p-6 text-slate-900 shadow-elevated">
                <div className="flex items-center gap-2.5 mb-5">
                  <div className="rounded-xl bg-royal-50 p-2.5 text-royal-600">
                    <TrainFront className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-navy-900">Quick Train Search</h2>
                    <p className="text-xs text-slate-500">
                      Direct &amp; mid-journey segment availability
                    </p>
                  </div>
                </div>

                <form onSubmit={handleQuickSearch} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      From Station
                    </label>
                    <select
                      value={from}
                      onChange={(e) => setFrom(e.target.value)}
                      className="input-field"
                    >
                      {stations.length === 0 ? (
                        <>
                          <option value="BPL">BPL — Bhopal Junction</option>
                          <option value="ET">ET — Itarsi Junction</option>
                        </>
                      ) : (
                        stations.map((s) => (
                          <option key={s.code} value={s.code}>
                            {s.code} — {s.name}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      To Station
                    </label>
                    <select
                      value={to}
                      onChange={(e) => setTo(e.target.value)}
                      className="input-field"
                    >
                      {stations.length === 0 ? (
                        <>
                          <option value="NGP">NGP — Nagpur Junction</option>
                          <option value="R">R — Raipur Junction</option>
                        </>
                      ) : (
                        stations.map((s) => (
                          <option key={s.code} value={s.code}>
                            {s.code} — {s.name}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      Journey Date
                    </label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="input-field"
                      required
                    />
                  </div>

                  <button type="submit" className="btn-primary w-full py-3">
                    Find Available Segments
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>

                <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>Try showcase route: ET → NGP</span>
                  <button
                    type="button"
                    onClick={() => {
                      setFrom('ET');
                      setTo('NGP');
                    }}
                    className="font-semibold text-royal-600 hover:underline"
                  >
                    Load Mid-Journey Demo
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-3xl font-extrabold text-navy-900">
            Engineered for Zero Wasted Berths
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Every booking runs through transactional segment verification, real-time waiting-list promotion, and automated upgrade monitoring.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            {
              icon: Layers,
              title: 'Dynamic Seat Allocation',
              desc: 'Station stops map to discrete route segments [fromIndex, toIndex) with MongoDB atomic transactions preventing overlap.',
            },
            {
              icon: TrainFront,
              title: 'Mid-Journey Discovery',
              desc: 'Uncovers vacant intermediate legs like Itarsi → Nagpur on seats already booked before or after your stop.',
            },
            {
              icon: Clock,
              title: 'Intelligent Waiting Queue',
              desc: 'When a confirmed passenger cancels, eligible waitlisted tickets for that segment auto-promote immediately.',
            },
            {
              icon: Users,
              title: 'Smart Group Booking',
              desc: 'Finds adjacent berths within the same bay or coach, plus intelligent multi-coach alternatives.',
            },
            {
              icon: ArrowUpCircle,
              title: 'Smart Seat Upgrades',
              desc: 'Monitors higher-class vacancies across your segment and presents one-click discounted upgrade offers.',
            },
            {
              icon: ShieldCheck,
              title: 'Concurrency-Safe & Auditable',
              desc: 'Partial unique leg indexes + full SeatAllocation lifecycle audit history + QR verified tickets.',
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div key={feat.title} className="card-surface p-6 hover:shadow-elevated transition-shadow">
                <div className="inline-flex rounded-xl bg-royal-50 p-3 text-royal-600 mb-4">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-navy-900">{feat.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-12 rounded-2xl bg-navy-900 p-8 text-white flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-wider">
              <CheckCircle2 className="h-4 w-4" />
              Ready for Future Ecosystem Expansion
            </div>
            <h3 className="text-xl font-bold">
              Modular Architecture for Parts 2–5
            </h3>
            <p className="text-sm text-slate-300">
              Built cleanly for future AI prediction, real-time GPS journey telemetry, passenger assistance, and business analytics.
            </p>
          </div>
          <Link to="/login" className="btn-primary shrink-0">
            Sign In to Demo Account
          </Link>
        </div>
      </section>
    </div>
  );
}
