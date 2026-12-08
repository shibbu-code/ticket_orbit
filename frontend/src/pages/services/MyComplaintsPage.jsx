import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileWarning, Plus } from 'lucide-react';
import { servicesApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';

const COMPLAINT_STATUSES = ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected'];

export function MyComplaintsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [complaints, setComplaints] = useState([]);
  const [responses, setResponses] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await servicesApi.listComplaints();
      setComplaints(list);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdminUpdate = async (id, status) => {
    try {
      await servicesApi.updateComplaintStatus(id, {
        status,
        adminResponse: responses[id] || '',
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingState message="Loading complaints..." />;

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-navy-900">
            {isAdmin ? 'Admin Complaint Management' : 'My Complaints'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">Track complaint progress and administrative responses.</p>
        </div>
        <Link to="/services/complaints/new" className="btn-primary text-xs self-start">
          <Plus className="h-4 w-4" />
          New Complaint
        </Link>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {complaints.length === 0 ? (
        <div className="card-surface p-10 text-center space-y-3">
          <FileWarning className="h-10 w-10 text-amber-500 mx-auto" />
          <p className="text-base font-bold text-navy-900">No complaints submitted yet</p>
        </div>
      ) : (
        <div className="space-y-4">
          {complaints.map((c) => (
            <div key={c._id} className="card-surface p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-mono text-xs font-bold bg-navy-900 text-white px-2.5 py-0.5 rounded">
                    {c.complaintId}
                  </span>
                  <span className="text-sm font-bold text-navy-900">{c.category}</span>
                  <StatusBadge
                    status={
                      c.status === 'Resolved'
                        ? 'CONFIRMED'
                        : c.status === 'Rejected'
                        ? 'FAILED'
                        : 'WAITING'
                    }
                  />
                  {c.pnr && <span className="text-xs font-mono text-slate-500">PNR {c.pnr}</span>}
                </div>
                <span className="text-xs text-slate-500">
                  {new Date(c.createdAt).toLocaleString()}
                </span>
              </div>

              <p className="text-sm text-slate-700">{c.description}</p>

              {c.adminResponse && (
                <div className="rounded-xl bg-royal-50 border border-royal-200 p-3 text-xs text-navy-900">
                  <strong>Admin Response:</strong> {c.adminResponse}
                </div>
              )}

              {isAdmin && (
                <div className="border-t border-slate-100 pt-3 flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    placeholder="Write admin response..."
                    value={responses[c._id] ?? c.adminResponse ?? ''}
                    onChange={(e) => setResponses({ ...responses, [c._id]: e.target.value })}
                    className="input-field flex-1 text-xs"
                  />
                  <div className="flex gap-2">
                    {COMPLAINT_STATUSES.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleAdminUpdate(c._id, st)}
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold border ${
                          c.status === st
                            ? 'bg-royal-600 text-white border-royal-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
