import { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { servicesApi } from '../../api/endpoints';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';

export function AssistanceHistoryPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      servicesApi.listComplaints(),
      servicesApi.listAccessibilityRequests(),
      servicesApi.listEmergencyRequests(),
      servicesApi.listMyClaims(),
    ])
      .then(([complaints, access, emerg, claims]) => {
        const merged = [
          ...complaints.map((c) => ({
            id: c._id,
            ref: c.complaintId,
            kind: 'Complaint',
            summary: `${c.category}: ${c.description}`,
            status: c.status,
            createdAt: c.createdAt,
          })),
          ...access.map((a) => ({
            id: a._id,
            ref: a.requestId,
            kind: 'Accessibility',
            summary: `${a.stationCode} (${a.journeyDate}) — ${a.assistanceTypes.join(', ')}`,
            status: a.status,
            createdAt: a.createdAt,
          })),
          ...emerg.map((e) => ({
            id: e._id,
            ref: e.requestId,
            kind: 'Emergency (Demo)',
            summary: `${e.issueCategory}: ${e.description}`,
            status: e.status,
            createdAt: e.createdAt,
          })),
          ...claims.map((cl) => ({
            id: cl._id,
            ref: cl.claimId,
            kind: 'Lost & Found Claim',
            summary: `${cl.report?.itemName || 'Item'} (${cl.report?.reportId || ''})`,
            status: cl.status,
            createdAt: cl.createdAt,
          })),
        ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        setItems(merged);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState message="Loading assistance request history..." />;

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold text-navy-900">Assistance Request History</h1>
        <p className="text-sm text-slate-600 mt-1">
          Unified log of your complaints, accessibility requests, emergency alerts, and lost-and-found claims.
        </p>
      </div>

      <ErrorBanner message={error} />

      {items.length === 0 ? (
        <div className="card-surface p-10 text-center space-y-2 text-sm text-slate-500">
          <History className="h-9 w-9 text-slate-400 mx-auto" />
          <p>No assistance requests recorded yet.</p>
        </div>
      ) : (
        <div className="card-surface divide-y divide-slate-100 overflow-hidden">
          {items.map((item) => (
            <div key={item.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-mono text-xs font-bold bg-navy-900 text-white px-2 py-0.5 rounded">
                    {item.ref}
                  </span>
                  <span className="text-xs font-bold uppercase text-royal-700">{item.kind}</span>
                  <StatusBadge
                    status={
                      ['Resolved', 'Completed', 'Approved', 'Returned'].includes(item.status)
                        ? 'CONFIRMED'
                        : ['Rejected', 'Cancelled'].includes(item.status)
                        ? 'CANCELLED'
                        : 'WAITING'
                    }
                  />
                </div>
                <p className="text-sm text-slate-700">{item.summary}</p>
              </div>
              <span className="text-xs text-slate-500 shrink-0">
                {new Date(item.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
