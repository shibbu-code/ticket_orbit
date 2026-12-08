import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Clock, Sparkles, TrainFront } from 'lucide-react';
import { trainsApi } from '../api/endpoints';
import { useBookingFlow } from '../context/BookingFlowContext';
import { useSocket } from '../context/SocketContext';
import { SeatMapVisualizer } from '../components/SeatMapVisualizer';
import { SegmentTimeline } from '../components/SegmentTimeline';
import { LoadingState } from '../components/LoadingState';
import { ErrorBanner } from '../components/ErrorBanner';

export function SeatSelectionPage() {
  const { trainId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { updateFlow } = useBookingFlow();
  const { socket } = useSocket();

  const from = searchParams.get('from') || 'BPL';
  const to = searchParams.get('to') || 'NGP';
  const date = searchParams.get('date') || new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const selectedClass = searchParams.get('class') || '';

  const [seatData, setSeatData] = useState(null);
  const [activeCoachCode, setActiveCoachCode] = useState('');
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSeatMap = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await trainsApi.getSeatMap(trainId, {
        date,
        from,
        to,
        ...(selectedClass ? { coachClass: selectedClass } : {}),
      });
      setSeatData(data);
      if (data.coaches.length > 0) {
        setActiveCoachCode((prev) =>
          data.coaches.some((c) => c.coachCode === prev) ? prev : data.coaches[0].coachCode
        );
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSeatMap();
  }, [trainId, from, to, date, selectedClass]);

  // Real-time Socket.IO room updates
  useEffect(() => {
    if (!socket) return undefined;
    socket.emit('join:train', { trainId, journeyDate: date });
    const handler = () => {
      loadSeatMap();
    };
    socket.on('seat:availability_updated', handler);
    return () => {
      socket.emit('leave:train', { trainId, journeyDate: date });
      socket.off('seat:availability_updated', handler);
    };
  }, [socket, trainId, date]);

  const activeCoach = useMemo(
    () => seatData?.coaches?.find((c) => c.coachCode === activeCoachCode) || seatData?.coaches?.[0],
    [seatData, activeCoachCode]
  );

  const totalAvailableInClass = useMemo(
    () => (seatData?.coaches || []).reduce((acc, c) => acc + c.availableSeats, 0),
    [seatData]
  );

  const handleToggleSeat = (seat) => {
    setSelectedSeats((prev) => {
      const exists = prev.some((s) => s._id === seat._id);
      if (exists) return prev.filter((s) => s._id !== seat._id);
      if (prev.length >= 6) return prev;
      return [...prev, seat];
    });
  };

  const handleProceed = (waitlistMode = false) => {
    const cls = activeCoach?.coachClass || selectedClass || '3A';
    updateFlow({
      train: seatData.train,
      journeyDate: date,
      fromCode: from,
      toCode: to,
      coachClass: cls,
      selectedSeats: waitlistMode ? [] : selectedSeats,
      farePerPassenger: activeCoach?.farePerPassenger || 0,
      bookingType: seatData.segment.isMidJourney ? 'MID_JOURNEY' : 'STANDARD',
      groupBookingMeta: null,
      waitlistMode,
    });
    navigate('/booking/passengers');
  };

  if (loading) return <LoadingState message="Loading interactive dynamic seat map..." />;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <ErrorBanner message={error} onRetry={loadSeatMap} />

      {seatData && (
        <>
          {/* Header */}
          <div className="rounded-2xl bg-navy-900 p-6 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-royal-300 uppercase">
                <TrainFront className="h-4 w-4" />
                {seatData.train.trainNumber} • {seatData.train.name}
                {seatData.segment.isMidJourney && (
                  <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-royal-600 px-2.5 py-0.5 text-[10px] text-white">
                    <Sparkles className="h-3 w-3" />
                    Mid-Journey Segment
                  </span>
                )}
              </div>
              <h1 className="text-2xl font-extrabold mt-1">
                {seatData.segment.fromStationCode} → {seatData.segment.toStationCode} ({date})
              </h1>
              <p className="text-xs text-slate-300 mt-1">
                {seatData.segment.distanceKm} km • Duration {seatData.segment.durationLabel} • Segment [{seatData.segment.fromIndex} → {seatData.segment.toIndex})
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {['1A', '2A', '3A', 'CC', 'SL'].map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => {
                    setSelectedSeats([]);
                    setSearchParams({ from, to, date, class: cls });
                  }}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold border transition ${
                    (activeCoach?.coachClass || selectedClass) === cls
                      ? 'border-royal-400 bg-royal-600 text-white'
                      : 'border-navy-700 bg-navy-800 text-slate-300 hover:bg-navy-700'
                  }`}
                >
                  {cls}
                </button>
              ))}
            </div>
          </div>

          <div className="card-surface p-5">
            <SegmentTimeline
              stops={seatData.stops}
              fromIndex={seatData.segment.fromIndex}
              toIndex={seatData.segment.toIndex}
            />
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            {/* Interactive Coach Map */}
            <div className="lg:col-span-8 card-surface p-6 space-y-5">
              {/* Coach Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex flex-wrap gap-2">
                  {seatData.coaches.map((c) => (
                    <button
                      key={c.coachCode}
                      type="button"
                      onClick={() => setActiveCoachCode(c.coachCode)}
                      className={`rounded-xl border px-4 py-2 text-xs font-bold transition ${
                        activeCoach?.coachCode === c.coachCode
                          ? 'border-royal-600 bg-royal-600 text-white shadow-sm'
                          : 'border-slate-200 bg-white text-navy-900 hover:bg-slate-50'
                      }`}
                    >
                      Coach {c.coachCode} ({c.availableSeats} free)
                    </button>
                  ))}
                </div>
                {activeCoach?.reusableSeatsCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-royal-50 border border-royal-200 px-3 py-1 text-xs font-semibold text-royal-700">
                    <Sparkles className="h-3.5 w-3.5" />
                    {activeCoach.reusableSeatsCount} dynamic reusable seat(s) in {activeCoach.coachCode}
                  </span>
                )}
              </div>

              <SeatMapVisualizer
                coach={activeCoach}
                stops={seatData.stops}
                selectedSeatIds={selectedSeats.map((s) => s._id)}
                onToggleSeat={handleToggleSeat}
              />
            </div>

            {/* Selection Summary Sidebar */}
            <div className="lg:col-span-4 space-y-4">
              <div className="card-surface p-6 sticky top-24 space-y-5">
                <h2 className="text-lg font-bold text-navy-900">Selected Seats</h2>

                {selectedSeats.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">
                    Click any green or reusable blue seat on the coach layout to select up to 6 berths.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {selectedSeats.map((s) => (
                      <div
                        key={s._id}
                        className="flex items-center justify-between rounded-xl bg-royal-50 border border-royal-200 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <span className="font-bold text-navy-900">{s.seatLabel}</span>
                          <span className="ml-2 text-slate-600">({s.berthType})</span>
                          {s.hasNonOverlappingReuse && (
                            <span className="ml-2 text-[10px] font-semibold text-royal-700">
                              • Dynamic Reuse
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleSeat(s)}
                          className="text-rose-600 font-semibold hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="border-t border-slate-100 pt-4 space-y-2 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Fare per passenger</span>
                    <span className="font-mono font-bold text-navy-900">
                      ₹{activeCoach?.farePerPassenger || 0}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-extrabold text-navy-900">
                    <span>Estimated Total</span>
                    <span className="font-mono">
                      ₹{(activeCoach?.farePerPassenger || 0) * Math.max(1, selectedSeats.length)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={selectedSeats.length === 0}
                  onClick={() => handleProceed(false)}
                  className="btn-primary w-full py-3"
                >
                  Continue with {selectedSeats.length || 0} Seat(s)
                  <ArrowRight className="h-4 w-4" />
                </button>

                {totalAvailableInClass === 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-800">
                      <Clock className="h-4 w-4" />
                      All seats in {activeCoach?.coachClass} are currently booked
                    </div>
                    <button
                      type="button"
                      onClick={() => handleProceed(true)}
                      className="w-full rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-700"
                    >
                      Join Intelligent Waiting List
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
