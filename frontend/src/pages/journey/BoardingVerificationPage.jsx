import { useEffect, useState } from 'react';
import { CheckCircle2, QrCode, ShieldAlert, XCircle } from 'lucide-react';
import { journeyApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';

export function BoardingVerificationPage() {
  const { user } = useAuth();
  const [qrToken, setQrToken] = useState('');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');

  const isAuthorized = ['STAFF', 'ADMIN'].includes(user?.role);

  const loadHistory = async () => {
    if (!isAuthorized) return;
    try {
      const list = await journeyApi.getVerificationHistory();
      setHistory(list);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadHistory();
  }, [isAuthorized]);

  if (!isAuthorized) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="card-surface p-8 text-center space-y-3">
          <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto" />
          <h1 className="text-xl font-extrabold text-navy-900">Authorized Station Staff Only</h1>
          <p className="text-sm text-slate-600">
            Sign in with Station Staff (<strong>staff@ticketorbit.dev</strong> / <strong>Staff@2026</strong>) or Admin credentials to verify passenger QR boarding passes.
          </p>
        </div>
      </div>
    );
  }

  const handleVerify = async (e) => {
    e.preventDefault();
    setVerifying(true);
    setError('');
    setResult(null);
    try {
      const res = await journeyApi.verifyBoarding(qrToken);
      setResult(res);
      await loadHistory();
    } catch (err) {
      setError(err.message);
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="rounded-2xl bg-navy-900 p-6 text-white">
        <div className="flex items-center gap-2 text-xs font-bold uppercase text-royal-300">
          <QrCode className="h-4 w-4" />
          Authorized Staff Boarding Scanner
        </div>
        <h1 className="text-2xl font-extrabold mt-1">QR Boarding Pass Verification</h1>
        <p className="text-xs text-slate-300 mt-1">
          Server-side HMAC signature validation with duplicate-scan rejection and audit logging.
        </p>
      </div>

      <ErrorBanner message={error} />

      <div className="card-surface p-6 space-y-4">
        <form onSubmit={handleVerify} className="space-y-3">
          <label className="block text-xs font-bold uppercase text-slate-500">
            Scanned QR Token (Paste token from passenger QR Pass)
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              required
              value={qrToken}
              onChange={(e) => setQrToken(e.target.value)}
              placeholder="tobp.<bookingId>.<nonce>.<signature>"
              className="input-field font-mono text-xs flex-1"
            />
            <button type="submit" disabled={verifying} className="btn-primary shrink-0">
              {verifying ? 'Verifying...' : 'Verify Boarding'}
            </button>
          </div>
        </form>

        {result && (
          <div
            className={`rounded-2xl border p-5 space-y-3 ${
              result.valid
                ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                : 'border-rose-300 bg-rose-50 text-rose-950'
            }`}
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 font-bold text-base">
                {result.valid ? (
                  <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                ) : (
                  <XCircle className="h-6 w-6 text-rose-600" />
                )}
                <span>{result.message}</span>
              </div>
              <StatusBadge
                status={
                  result.verificationStatus === 'VERIFIED'
                    ? 'CONFIRMED'
                    : result.verificationStatus === 'ALREADY_VERIFIED'
                    ? 'WAITING'
                    : 'FAILED'
                }
              />
            </div>

            {result.details && (
              <div className="rounded-xl bg-white border border-emerald-200 p-4 text-xs space-y-2">
                <p className="font-bold text-navy-900">
                  PNR {result.details.pnr} • {result.details.trainNumber} {result.details.trainName} •{' '}
                  {result.details.segment} ({result.details.journeyDate}) • Class {result.details.coachClass}
                </p>
                <div className="flex flex-wrap gap-2">
                  {result.details.passengers.map((p, idx) => (
                    <span
                      key={idx}
                      className="rounded-lg bg-slate-100 px-3 py-1 font-semibold text-navy-900"
                    >
                      {p.name} ({p.age}, {p.gender}) — {p.seatLabel} ({p.berthType})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Verification Audit Log */}
      <div className="card-surface p-6 space-y-3">
        <h2 className="text-base font-bold text-navy-900">Recent Boarding Verification History</h2>
        {history.length === 0 ? (
          <p className="text-xs text-slate-500">No boarding passes verified yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 pr-3">PNR</th>
                  <th className="py-2 pr-3">Train</th>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Scan Attempts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((h) => (
                  <tr key={h._id}>
                    <td className="py-2.5 pr-3 font-mono font-bold text-navy-900">{h.pnr}</td>
                    <td className="py-2.5 pr-3">{h.train?.trainNumber}</td>
                    <td className="py-2.5 pr-3">{h.journeyDate}</td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge status={h.status === 'VERIFIED' ? 'CONFIRMED' : 'WAITING'} />
                    </td>
                    <td className="py-2.5 text-slate-600">{h.verificationHistory?.length || 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
