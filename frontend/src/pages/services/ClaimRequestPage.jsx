import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { servicesApi } from '../../api/endpoints';
import { ErrorBanner } from '../../components/ErrorBanner';

export function ClaimRequestPage() {
  const { reportId } = useParams();
  const navigate = useNavigate();
  const [verificationDetails, setVerificationDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await servicesApi.submitClaim(reportId, verificationDetails);
      navigate('/services/lost-found');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link to="/services/lost-found" className="inline-flex items-center gap-1.5 text-xs font-bold text-royal-600 hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Lost &amp; Found
      </Link>

      <div className="card-surface p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-royal-50 p-2.5 text-royal-600">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-navy-900">Submit Ownership Claim</h1>
            <p className="text-xs text-slate-500">Verification is reviewed by authorized administrators before release.</p>
          </div>
        </div>

        <ErrorBanner message={error} />

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
              Unique Identifying Proof / Verification Details
            </label>
            <textarea
              required
              minLength={8}
              rows={4}
              value={verificationDetails}
              onChange={(e) => setVerificationDetails(e.target.value)}
              placeholder="Provide serial number, unique stickers, contents inside bag, or PNR details..."
              className="input-field"
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
            {submitting ? 'Submitting Claim...' : 'Submit Verification Claim'}
          </button>
        </form>
      </div>
    </div>
  );
}
