import { useMemo, useState } from 'react';
import { Check, Info, Sparkles } from 'lucide-react';

export function SeatMapVisualizer({
  coach,
  stops = [],
  selectedSeatIds = [],
  onToggleSeat,
  maxSelect = 6,
}) {
  const [inspectedSeat, setInspectedSeat] = useState(null);

  const bays = useMemo(() => {
    if (!coach?.seats) return [];
    const grouped = new Map();
    for (const seat of coach.seats) {
      if (!grouped.has(seat.bayNumber)) grouped.set(seat.bayNumber, []);
      grouped.get(seat.bayNumber).push(seat);
    }
    return Array.from(grouped.entries()).sort((a, b) => a[0] - b[0]);
  }, [coach]);

  if (!coach) return null;

  const totalLegs = Math.max(1, stops.length - 1);

  return (
    <div className="space-y-5">
      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs font-medium text-slate-700">
        <div className="flex items-center gap-2">
          <span className="h-5 w-5 rounded-md border-2 border-emerald-500 bg-white inline-block" />
          <span>Available</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-5 w-5 rounded-md border-2 border-royal-500 bg-royal-50 inline-flex items-center justify-center">
            <Sparkles className="h-3 w-3 text-royal-600" />
          </span>
          <span>Dynamic Reusable (Free on your leg)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-5 w-5 rounded-md bg-royal-600 border-2 border-royal-700 inline-block" />
          <span>Selected</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-5 w-5 rounded-md bg-slate-200 border border-slate-300 inline-block" />
          <span>Occupied on overlapping leg</span>
        </div>
      </div>

      {/* Coach Bays Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {bays.map(([bayNum, seats]) => (
          <div
            key={bayNum}
            className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5"
          >
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Bay {bayNum} • Coach {coach.coachCode}
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                {seats.filter((s) => s.isAvailable).length}/{seats.length} free
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {seats.map((seat) => {
                const isSelected = selectedSeatIds.includes(seat._id);
                const disabled = !seat.isAvailable;
                const atLimit = !isSelected && selectedSeatIds.length >= maxSelect;

                return (
                  <button
                    key={seat._id}
                    type="button"
                    onMouseEnter={() => setInspectedSeat(seat)}
                    onFocus={() => setInspectedSeat(seat)}
                    onClick={() => {
                      setInspectedSeat(seat);
                      if (!disabled && (!atLimit || isSelected)) {
                        onToggleSeat(seat);
                      }
                    }}
                    disabled={disabled}
                    className={`relative flex flex-col items-center justify-center rounded-xl border-2 px-2 py-2.5 text-center transition-all ${
                      disabled
                        ? 'cursor-not-allowed border-slate-200 bg-slate-200/70 text-slate-400'
                        : isSelected
                        ? 'border-royal-700 bg-royal-600 text-white shadow-sm scale-[1.02]'
                        : seat.hasNonOverlappingReuse
                        ? 'border-royal-400 bg-royal-50 text-navy-900 hover:border-royal-600 hover:bg-royal-100'
                        : 'border-emerald-400 bg-white text-navy-900 hover:border-emerald-600 hover:bg-emerald-50/50'
                    }`}
                  >
                    {seat.hasNonOverlappingReuse && !isSelected && !disabled && (
                      <Sparkles className="absolute top-1 right-1 h-3 w-3 text-royal-600" />
                    )}
                    {isSelected && (
                      <Check className="absolute top-1 right-1 h-3 w-3 text-white" />
                    )}
                    <span className="text-sm font-bold leading-tight">{seat.seatNumber}</span>
                    <span
                      className={`text-[10px] font-semibold mt-0.5 ${
                        isSelected ? 'text-royal-100' : 'text-slate-500'
                      }`}
                    >
                      {seat.berthType}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Seat Segment Inspector */}
      {inspectedSeat && (
        <div className="rounded-2xl border border-royal-200 bg-royal-50/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-royal-600" />
              <span className="text-sm font-bold text-navy-900">
                Seat {inspectedSeat.seatLabel} ({inspectedSeat.berthType}) — Segment Occupancy Map
              </span>
            </div>
            <span
              className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                inspectedSeat.isAvailable
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-rose-100 text-rose-800'
              }`}
            >
              {inspectedSeat.hasNonOverlappingReuse
                ? 'Reusable Seat (Vacant on your leg)'
                : inspectedSeat.isAvailable
                ? 'Completely Vacant'
                : 'Occupied on your leg'}
            </span>
          </div>

          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${totalLegs}, minmax(0, 1fr))` }}>
            {Array.from({ length: totalLegs }).map((_, legIdx) => {
              const occupiedBy = (inspectedSeat.occupiedSegments || []).find(
                (seg) => legIdx >= seg.fromIndex && legIdx < seg.toIndex
              );
              const fromStop = stops[legIdx];
              const toStop = stops[legIdx + 1];
              return (
                <div
                  key={legIdx}
                  className={`rounded-lg border px-2 py-2 text-center text-[11px] font-semibold ${
                    occupiedBy
                      ? 'border-amber-300 bg-amber-100/80 text-amber-900'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  }`}
                >
                  <div>
                    {fromStop?.stationCode} → {toStop?.stationCode}
                  </div>
                  <div className="text-[10px] font-normal mt-0.5">
                    {occupiedBy ? `Booked (${occupiedBy.fromStationCode}→${occupiedBy.toStationCode})` : 'Vacant'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
