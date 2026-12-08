import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, GitBranch, Plus } from 'lucide-react';
import { journeyApi, trainsApi } from '../../api/endpoints';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';

function tomorrowDate() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function ConnectingJourneyPage() {
  const [connections, setConnections] = useState([]);
  const [trains, setTrains] = useState([]);
  const [stations, setStations] = useState([]);

  const [firstTrainId, setFirstTrainId] = useState('');
  const [secondTrainId, setSecondTrainId] = useState('');
  const [transferStationCode, setTransferStationCode] = useState('BPL');
  const [journeyDate, setJourneyDate] = useState(tomorrowDate());

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [cList, tList, sList] = await Promise.all([
        journeyApi.listConnections(),
        journeyApi.listTrains(),
        trainsApi.listStations(),
      ]);
      setConnections(cList);
      setTrains(tList);
      setStations(sList);
      if (tList.length >= 2) {
        setFirstTrainId((prev) => prev || tList[2]?._id || tList[0]._id);
        setSecondTrainId((prev) => prev || tList[0]._id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await journeyApi.createConnection({
        firstTrainId,
        secondTrainId,
        transferStationCode,
        journeyDate,
      });
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState message="Evaluating connecting journey transfer risks..." />;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold text-navy-900">Connecting Journey Protection</h1>
        <p className="text-sm text-slate-600 mt-1">
          Monitor multi-train transfers, compute live transfer buffer risk, and discover backup options without altering bookings.
        </p>
      </div>

      <ErrorBanner message={error} />

      {/* Add Connection Monitor */}
      <div className="card-surface p-6">
        <h2 className="text-base font-bold text-navy-900 mb-4 flex items-center gap-2">
          <Plus className="h-4 w-4 text-royal-600" />
          Add Connecting Train Pair to Monitor
        </h2>
        <form onSubmit={handleCreate} className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">First Train</label>
            <select value={firstTrainId} onChange={(e) => setFirstTrainId(e.target.value)} className="input-field">
              {trains.map((t) => (
                <option key={t._id} value={t._id}>{t.trainNumber} — {t.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Transfer Hub</label>
            <select
              value={transferStationCode}
              onChange={(e) => setTransferStationCode(e.target.value)}
              className="input-field"
            >
              {stations.map((s) => (
                <option key={s.code} value={s.code}>{s.code} — {s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Second Train</label>
            <select value={secondTrainId} onChange={(e) => setSecondTrainId(e.target.value)} className="input-field">
              {trains.map((t) => (
                <option key={t._id} value={t._id}>{t.trainNumber} — {t.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Journey Date</label>
            <input type="date" value={journeyDate} onChange={(e) => setJourneyDate(e.target.value)} className="input-field" required />
          </div>
          <button type="submit" disabled={submitting} className="btn-primary py-2.5">
            {submitting ? 'Evaluating...' : 'Protect Connection'}
          </button>
        </form>
      </div>

      {/* Monitored Connections List */}
      <div className="space-y-4">
        {connections.length === 0 ? (
          <div className="card-surface p-10 text-center text-sm text-slate-500">
            No connecting journeys added yet.
          </div>
        ) : (
          connections.map((c) => {
            const riskStyle =
              c.riskLevel === 'HIGH'
                ? 'border-rose-300 bg-rose-50/40'
                : c.riskLevel === 'MEDIUM'
                ? 'border-amber-300 bg-amber-50/40'
                : 'border-emerald-200 bg-white';

            return (
              <div key={c._id} className={`card-surface p-6 space-y-4 border ${riskStyle}`}>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <GitBranch className="h-4 w-4 text-royal-600" />
                      <span className="text-base font-extrabold text-navy-900">
                        {c.firstLeg.trainNumber} ({c.firstLeg.fromCode}→{c.transferStationCode}) +{' '}
                        {c.secondLeg.trainNumber} ({c.transferStationCode}→{c.secondLeg.toCode})
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          c.riskLevel === 'HIGH'
                            ? 'bg-rose-100 text-rose-800'
                            : c.riskLevel === 'MEDIUM'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {c.riskLevel} RISK
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      Leg 1 Est. Arrival: <strong>{c.firstLeg.estimatedArrival}</strong> • Leg 2 Est. Departure:{' '}
                      <strong>{c.secondLeg.estimatedDeparture}</strong> at {c.transferStationCode}
                    </p>
                  </div>

                  <div className="text-left md:text-right">
                    <p className="text-xs text-slate-500">Remaining Transfer Time</p>
                    <p className="text-2xl font-extrabold font-mono text-navy-900">
                      {c.estimatedTransferMinutes} min
                    </p>
                    <p className="text-[11px] text-slate-500">
                      (Scheduled: {c.scheduledTransferMinutes} min)
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  {c.riskLevel === 'LOW' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                  )}
                  <span>{c.alertMessage}</span>
                </div>

                {c.alternativeSuggestions?.length > 0 && (
                  <div className="border-t border-slate-200/80 pt-3 space-y-2">
                    <p className="text-xs font-bold uppercase text-slate-500">
                      Suggested Alternative Options from {c.transferStationCode} → {c.secondLeg.toCode}
                    </p>
                    <div className="grid sm:grid-cols-3 gap-2.5">
                      {c.alternativeSuggestions.map((alt, idx) => (
                        <div key={idx} className="rounded-xl bg-white border border-slate-200 p-3 text-xs">
                          <p className="font-bold text-navy-900">
                            {alt.trainNumber} {alt.trainName}
                          </p>
                          <p className="text-slate-600 mt-0.5">
                            Dep {alt.departureTime} • {alt.durationLabel} • ₹{alt.lowestFare}
                          </p>
                        </div>
                      ))}
                    </div>
                    <Link
                      to={`/journey/alternatives?from=${c.transferStationCode}&to=${c.secondLeg.toCode}&date=${c.secondLeg.journeyDate}`}
                      className="inline-block text-xs font-bold text-royal-600 hover:underline"
                    >
                      Compare All Alternatives →
                    </Link>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
