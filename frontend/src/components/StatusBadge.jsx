export function StatusBadge({ status }) {
  const normalized = String(status || '').toUpperCase();

  const styles = {
    CONFIRMED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    AVAILABLE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    PROMOTED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    UPGRADED: 'bg-royal-50 text-royal-700 border-royal-200',
    OFFER_AVAILABLE: 'bg-royal-50 text-royal-700 border-royal-200',
    WAITING: 'bg-amber-50 text-amber-700 border-amber-200',
    WAITLIST: 'bg-amber-50 text-amber-700 border-amber-200',
    MONITORING: 'bg-amber-50 text-amber-700 border-amber-200',
    PENDING_PAYMENT: 'bg-slate-100 text-slate-700 border-slate-200',
    CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
    FAILED: 'bg-rose-50 text-rose-700 border-rose-200',
    DECLINED: 'bg-slate-100 text-slate-600 border-slate-200',
  };

  const cls = styles[normalized] || 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          ['CONFIRMED', 'AVAILABLE', 'PROMOTED'].includes(normalized)
            ? 'bg-emerald-500'
            : ['WAITING', 'WAITLIST', 'MONITORING'].includes(normalized)
            ? 'bg-amber-500'
            : ['UPGRADED', 'OFFER_AVAILABLE'].includes(normalized)
            ? 'bg-royal-500'
            : ['CANCELLED', 'FAILED'].includes(normalized)
            ? 'bg-rose-500'
            : 'bg-slate-400'
        }`}
      />
      {normalized.replace(/_/g, ' ')}
    </span>
  );
}
