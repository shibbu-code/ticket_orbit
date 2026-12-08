import { useState } from 'react';
import { CreditCard, ShieldCheck, Smartphone, Building2, Wallet, XCircle, CheckCircle2, Loader2 } from 'lucide-react';

export function PaymentModal({
  isOpen,
  amount,
  pnr,
  loading,
  onClose,
  onConfirmPayment,
}) {
  const [method, setMethod] = useState('UPI');
  const [scenario, setScenario] = useState('SUCCESS');

  if (!isOpen) return null;

  const methods = [
    { id: 'UPI', label: 'UPI Instant', icon: Smartphone },
    { id: 'CARD', label: 'Credit / Debit Card', icon: CreditCard },
    { id: 'NETBANKING', label: 'Net Banking', icon: Building2 },
    { id: 'WALLET', label: 'Orbit Wallet', icon: Wallet },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-elevated overflow-hidden">
        <div className="bg-navy-900 px-6 py-4 text-white flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-royal-300 font-semibold">
              Simulated Payment Gateway
            </p>
            <h3 className="text-lg font-bold">PNR {pnr}</h3>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-300">Total Payable</p>
            <p className="text-xl font-extrabold font-mono">₹{amount}</p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Payment Method
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {methods.map((m) => {
                const Icon = m.icon;
                const active = method === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMethod(m.id)}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all ${
                      active
                        ? 'border-royal-600 bg-royal-50 text-royal-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Test Simulation Outcome
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setScenario('SUCCESS')}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all ${
                  scenario === 'SUCCESS'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Simulate Success
              </button>
              <button
                type="button"
                onClick={() => setScenario('FAIL')}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all ${
                  scenario === 'FAIL'
                    ? 'border-rose-600 bg-rose-50 text-rose-800'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <XCircle className="h-4 w-4 text-rose-600" />
                Simulate Failure
              </button>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 border border-slate-200">
            <ShieldCheck className="h-4 w-4 text-royal-600 shrink-0 mt-0.5" />
            <span>
              Protected by idempotency keys &amp; atomic MongoDB transactions. Failed payments release held seats cleanly.
            </span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => onConfirmPayment({ method, simulationScenario: scenario })}
              className="btn-primary"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? 'Processing...' : `Pay ₹${amount}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
