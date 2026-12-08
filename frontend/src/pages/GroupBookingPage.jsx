import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Sparkles, Users, ArrowRight } from 'lucide-react';
import { bookingsApi, trainsApi } from '../api/endpoints';
import { useBookingFlow } from '../context/BookingFlowContext';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingState } from '../components/LoadingState';

function tomorrowDate() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function GroupBookingPage() {
  const navigate = useNavigate();
  const { updateFlow } = useBookingFlow();

  const [stations, setStations] = useState([]);
  const [from, setFrom] = useState('BPL');
  const [to, setTo] = useState('R');
  const [date, setDate] = useState(tomorrowDate());
  const [coachClass, setCoachClass] = useState('3A');
  const [groupSize, setGroupSize] = useState(3);

  const [matchingTrains, setMatchingTrains] = useState([]);
  const [selectedTrainId, setSelectedTrainId] = useState('');
  const [suggestions, setSuggestions] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    trainsApi.listStations().then(setStations).catch(() => {});
  }, []);

  const handleFindGroupOptions = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuggestions(null);
    try {
      const searchRes = await trainsApi.searchTrains({ from, to, date, coachClass });
      setMatchingTrains(searchRes.trains || []);
      const firstTrain = searchRes.trains?.[0];
      if (!firstTrain) {
        setError(`No trains serving ${from} → ${to} in class ${coachClass}.`);
        return;
      }
      setSelectedTrainId(firstTrain.trainId);
      const groupRes = await bookingsApi.suggestGroupSeats({
        trainId: firstTrain.trainId,
        journeyDate: date,
        fromCode: from,
        toCode: to,
        coachClass,
        groupSize: Number(groupSize),
      });
      setSuggestions(groupRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchTrain = async (trainId) => {
    setSelectedTrainId(trainId);
    setLoading(true);
    setError('');
    try {
      const groupRes = await bookingsApi.suggestGroupSeats({
        trainId,
        journeyDate: date,
        fromCode: from,
        toCode: to,
        coachClass,
        groupSize: Number(groupSize),
      });
      setSuggestions(groupRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleBookCombo = (combo) => {
    updateFlow({
      train: suggestions.train,
      journeyDate: date,
      fromCode: from,
      toCode: to,
      coachClass,
      selectedSeats: combo.seats,
      farePerPassenger: combo.farePerPassenger,
      bookingType: 'GROUP',
      groupBookingMeta: {
        isGroup: true,
        adjacentSatisfied: combo.adjacentSatisfied,
        strategyUsed: combo.strategy,
      },
      waitlistMode: false,
    });
    navigate('/booking/passengers');
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold text-navy-900">Smart Group Booking</h1>
        <p className="text-sm text-slate-600 mt-1">
          Find adjacent berths inside the same bay, nearby bays in one coach, or smart split combinations.
        </p>
      </div>

      <div className="card-surface p-6">
        <form onSubmit={handleFindGroupOptions} className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">From</label>
            <select value={from} onChange={(e) => setFrom(e.target.value)} className="input-field">
              {stations.map((s) => (
                <option key={s.code} value={s.code}>{s.code} — {s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">To</label>
            <select value={to} onChange={(e) => setTo(e.target.value)} className="input-field">
              {stations.map((s) => (
                <option key={s.code} value={s.code}>{s.code} — {s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input-field" required />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Class</label>
            <select value={coachClass} onChange={(e) => setCoachClass(e.target.value)} className="input-field">
              <option value="1A">1A</option>
              <option value="2A">2A</option>
              <option value="3A">3A</option>
              <option value="CC">CC</option>
              <option value="SL">SL</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Passengers</label>
            <select value={groupSize} onChange={(e) => setGroupSize(Number(e.target.value))} className="input-field">
              {[2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>{n} Passengers</option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn-primary py-2.5">
            <Users className="h-4 w-4" />
            Find Seats
          </button>
        </form>
      </div>

      <ErrorBanner message={error} />

      {matchingTrains.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-500">Switch Train:</span>
          {matchingTrains.map((t) => (
            <button
              key={t.trainId}
              type="button"
              onClick={() => handleSwitchTrain(t.trainId)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${
                selectedTrainId === t.trainId
                  ? 'border-royal-600 bg-royal-600 text-white'
                  : 'border-slate-200 bg-white text-navy-900'
              }`}
            >
              {t.trainNumber} • {t.trainName}
            </button>
          ))}
        </div>
      )}

      {loading && <LoadingState message="Analyzing bay adjacency and coach combinations..." />}

      {suggestions && !loading && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-navy-900 p-5 text-white flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">
                {suggestions.train.trainNumber} • {suggestions.train.name}
              </h2>
              <p className="text-xs text-slate-300">
                {suggestions.segment.fromStationCode} → {suggestions.segment.toStationCode} • {suggestions.totalAvailableInClass} vacant seats in {suggestions.coachClass}
              </p>
            </div>
            <span className="rounded-full bg-royal-600 px-3 py-1 text-xs font-bold">
              {suggestions.combinations.length} combination(s) found
            </span>
          </div>

          {suggestions.combinations.length === 0 ? (
            <div className="card-surface p-8 text-center text-sm text-slate-600">
              Not enough vacant seats in {suggestions.coachClass} for a group of {suggestions.groupSize} on this segment.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {suggestions.combinations.map((combo, idx) => (
                <div
                  key={combo.id}
                  className={`card-surface p-6 space-y-4 ${
                    idx === 0 ? 'ring-2 ring-royal-500' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      {idx === 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-royal-600 uppercase mb-1">
                          <Sparkles className="h-3.5 w-3.5" />
                          Best Match
                        </span>
                      )}
                      <h3 className="text-base font-bold text-navy-900">{combo.label}</h3>
                    </div>
                    <span className="font-mono text-base font-extrabold text-navy-900">
                      ₹{combo.totalFare}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {combo.seats.map((s) => (
                      <span
                        key={s._id}
                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-xs font-bold text-emerald-800"
                      >
                        {s.seatLabel} ({s.berthType})
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                      <CheckCircle2
                        className={`h-4 w-4 ${
                          combo.adjacentSatisfied ? 'text-emerald-600' : 'text-amber-500'
                        }`}
                      />
                      {combo.adjacentSatisfied ? 'Adjacent Berths Guaranteed' : 'Alternative Seating'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleBookCombo(combo)}
                      className="btn-primary py-2 text-xs"
                    >
                      Book Group
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
