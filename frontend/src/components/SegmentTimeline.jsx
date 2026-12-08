export function SegmentTimeline({ stops = [], fromIndex = 0, toIndex = 1 }) {
  if (!stops.length) return null;

  return (
    <div className="w-full overflow-x-auto py-2">
      <div className="flex items-center min-w-[420px] justify-between gap-1">
        {stops.map((stop, idx) => {
          const isBoard = stop.stopOrder === fromIndex;
          const isDrop = stop.stopOrder === toIndex;
          const inJourney = stop.stopOrder >= fromIndex && stop.stopOrder <= toIndex;
          const legActive = stop.stopOrder >= fromIndex && stop.stopOrder < toIndex;

          return (
            <div key={stop.stationCode} className="flex flex-1 items-center last:flex-none">
              <div className="flex flex-col items-center text-center min-w-[68px]">
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold border-2 transition-colors ${
                    isBoard || isDrop
                      ? 'border-royal-600 bg-royal-600 text-white shadow-sm'
                      : inJourney
                      ? 'border-royal-500 bg-royal-50 text-royal-700'
                      : 'border-slate-300 bg-white text-slate-400'
                  }`}
                >
                  {stop.stopOrder + 1}
                </div>
                <span
                  className={`mt-1.5 text-xs font-bold ${
                    inJourney ? 'text-navy-900' : 'text-slate-400'
                  }`}
                >
                  {stop.stationCode}
                </span>
                <span className="text-[10px] text-slate-500 truncate max-w-[78px]">
                  {stop.departureTime || stop.arrivalTime}
                </span>
              </div>
              {idx < stops.length - 1 && (
                <div
                  className={`h-1 flex-1 mx-1 rounded-full ${
                    legActive ? 'bg-royal-500' : 'bg-slate-200'
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
