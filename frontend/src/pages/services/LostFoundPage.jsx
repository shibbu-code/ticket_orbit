import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PackageSearch, Plus, Search, ShieldCheck } from 'lucide-react';
import { servicesApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';

export function LostFoundPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [reports, setReports] = useState([]);
  const [myClaims, setMyClaims] = useState([]);
  const [adminClaims, setAdminClaims] = useState([]);
  const [query, setQuery] = useState('');
  const [reportType, setReportType] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [repList, claimList] = await Promise.all([
        servicesApi.searchLostFound({ q: query, reportType }),
        servicesApi.listMyClaims(),
      ]);
      setReports(repList);
      setMyClaims(claimList);
      if (isAdmin) {
        const allC = await servicesApi.listAllClaims();
        setAdminClaims(allC);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [reportType]);

  const handleReviewClaim = async (claimId, status) => {
    try {
      await servicesApi.reviewClaim(claimId, {
        status,
        adminNotes: `Claim marked ${status} after verification review.`,
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-navy-900">Smart Lost &amp; Found</h1>
          <p className="text-sm text-slate-600 mt-1">
            Search reported items, discover automatic station matches, and submit verified ownership claims.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 self-start">
          <Link to="/services/lost-found/report-lost" className="btn-secondary text-xs">
            <Plus className="h-3.5 w-3.5 text-rose-600" />
            Report Lost Item
          </Link>
          <Link to="/services/lost-found/report-found" className="btn-primary text-xs">
            <Plus className="h-3.5 w-3.5" />
            Report Found Item
          </Link>
        </div>
      </div>

      {/* Search Bar */}
      <div className="card-surface p-4 flex flex-wrap gap-3 items-center">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
          className="flex flex-1 min-w-[240px] gap-2"
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search item name, description, or report ID..."
            className="input-field flex-1"
          />
          <button type="submit" className="btn-primary text-xs">
            <Search className="h-4 w-4" />
            Search
          </button>
        </form>

        <div className="flex gap-2">
          {['', 'LOST', 'FOUND'].map((t) => (
            <button
              key={t || 'ALL'}
              type="button"
              onClick={() => setReportType(t)}
              className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                reportType === t
                  ? 'border-royal-600 bg-royal-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              {t || 'ALL'}
            </button>
          ))}
        </div>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {loading ? (
        <LoadingState message="Searching Lost & Found registry..." />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {reports.map((r) => (
            <div key={r._id} className="card-surface p-5 flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      r.reportType === 'FOUND'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {r.reportType}
                  </span>
                  <span className="font-mono text-xs text-slate-500">{r.reportId}</span>
                </div>
                <h2 className="text-base font-bold text-navy-900">{r.itemName}</h2>
                <p className="text-xs text-slate-600">{r.description}</p>
                <p className="text-xs text-slate-500">
                  Location: <strong>{r.locationStationCode}</strong> {r.locationDetails ? `(${r.locationDetails})` : ''}
                  {r.trainNumber ? ` • Train ${r.trainNumber}` : ''}
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <StatusBadge
                  status={
                    r.status === 'RETURNED'
                      ? 'CONFIRMED'
                      : r.status === 'OPEN'
                      ? 'AVAILABLE'
                      : 'WAITING'
                  }
                />
                {r.reportType === 'FOUND' && !['RETURNED', 'CLOSED'].includes(r.status) && (
                  <Link
                    to={`/services/lost-found/claim/${r._id}`}
                    className="text-xs font-bold text-royal-600 hover:underline"
                  >
                    Submit Claim →
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* My Claims */}
      {myClaims.length > 0 && (
        <div className="card-surface p-6 space-y-3">
          <h2 className="text-base font-bold text-navy-900 flex items-center gap-2">
            <PackageSearch className="h-4 w-4 text-royal-600" />
            My Claim Requests
          </h2>
          <div className="space-y-2">
            {myClaims.map((cl) => (
              <div key={cl._id} className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-mono font-bold text-navy-900">{cl.claimId}</span> •{' '}
                  <strong>{cl.report?.itemName}</strong> ({cl.report?.reportId})
                  {cl.adminNotes && <p className="text-slate-600 mt-0.5">Note: {cl.adminNotes}</p>}
                </div>
                <StatusBadge status={cl.status === 'Returned' || cl.status === 'Approved' ? 'CONFIRMED' : cl.status === 'Rejected' ? 'FAILED' : 'WAITING'} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Admin Claim Verification Console */}
      {isAdmin && adminClaims.length > 0 && (
        <div className="card-surface p-6 space-y-3 border-royal-200">
          <h2 className="text-base font-bold text-navy-900 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-royal-600" />
            Admin Claim Verification Queue
          </h2>
          <div className="space-y-3">
            {adminClaims.map((cl) => (
              <div key={cl._id} className="rounded-xl border border-slate-200 p-4 text-xs space-y-2">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-bold text-navy-900">
                    {cl.claimId} • {cl.report?.itemName} • Claimant: {cl.claimant?.fullName}
                  </span>
                  <StatusBadge status={cl.status === 'Returned' || cl.status === 'Approved' ? 'CONFIRMED' : cl.status === 'Rejected' ? 'FAILED' : 'WAITING'} />
                </div>
                <p className="text-slate-600">Verification Proof: {cl.verificationDetails}</p>
                <div className="flex flex-wrap gap-2">
                  {['Under Verification', 'Approved', 'Returned', 'Rejected'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleReviewClaim(cl._id, st)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-bold hover:bg-royal-50"
                    >
                      Mark {st}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
