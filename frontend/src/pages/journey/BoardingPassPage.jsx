import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Copy, Info, QrCode, ShieldCheck } from 'lucide-react';
import { journeyApi } from '../../api/endpoints';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';

export function BoardingPassPage() {
  const { bookingId } = useParams();
  const [pass, setPass] = useState(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    journeyApi
      .getBoardingPass(bookingId)
      .then(setPass)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [bookingId]);

  const copyToken = () => {
    if (!pass?.qrToken) return;
    navigator.clipboard.writeText(pass.qrToken);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) return <LoadingState message="Generating encrypted QR boarding pass..." />;
  if (error) return <div className="mx-auto max-w-3xl p-8"><ErrorBanner message={error} /></div>;
  if (!pass) return null;

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link to="/bookings" className="inline-flex items-center gap-1.5 text-xs font-bold text-royal-600 hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to My Bookings
      </Link>

      <div className="card-surface overflow-hidden">
        <div className="bg-navy-900 p-6 text-white flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-royal-300">
              <QrCode className="h-4 w-4" />
              Ticket Orbit Digital Boarding Pass
            </div>
            <h1 className="text-2xl font-extrabold mt-1">
              {pass.train?.trainNumber} • {pass.train?.name}
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              PNR: <strong className="font-mono">{pass.pnr}</strong> • Date: {pass.journeyDate}
            </p>
          </div>
          <StatusBadge status={pass.status === 'VERIFIED' ? 'CONFIRMED' : 'AVAILABLE'} />
        </div>

        <div className="p-6 sm:p-8 grid md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-7 space-y-4">
            <div>
              <p className="text-xs font-bold uppercase text-slate-500">Journey Segment</p>
              <p className="text-lg font-extrabold text-navy-900 mt-0.5">
                {pass.fromStationName} ({pass.departureTime}) → {pass.toStationName} ({pass.arrivalTime})
              </p>
              <p className="text-xs text-slate-600">Class: {pass.coachClass}</p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase text-slate-500">Passengers &amp; Seats</p>
              {pass.passengers.map((p, idx) => (
                <div
                  key={idx}
                  className="flex justify-between rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2 text-sm"
                >
                  <span className="font-bold text-navy-900">{p.name}</span>
                  <span className="font-mono font-bold text-royal-700">
                    {p.seatLabel} ({p.berthType})
                  </span>
                </div>
              ))}
            </div>

            {pass.status === 'VERIFIED' && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Boarding Verified at {new Date(pass.verifiedAt).toLocaleString()}
              </div>
            )}
          </div>

          <div className="md:col-span-5 flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-3">
            <img
              src={pass.qrImageDataUrl}
              alt="QR Boarding Pass"
              className="h-44 w-44 rounded-xl border border-slate-200 bg-white p-2"
            />
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
              <ShieldCheck className="h-4 w-4" />
              HMAC-Signed Opaque Token (Zero PII)
            </div>
            <button
              type="button"
              onClick={copyToken}
              className="btn-secondary w-full py-1.5 text-xs"
            >
              <Copy className="h-3.5 w-3.5" />
              {copied ? 'Copied QR Token!' : 'Copy Token for Staff Scan'}
            </button>
          </div>
        </div>

        <div className="border-t border-slate-100 bg-slate-50 px-6 py-3 flex items-center gap-2 text-xs text-slate-600">
          <Info className="h-4 w-4 text-royal-600 shrink-0" />
          <span>{pass.disclaimer}</span>
        </div>
      </div>
    </div>
  );
}
