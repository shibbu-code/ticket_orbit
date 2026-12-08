import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, RefreshCw, Shield, Activity } from 'lucide-react';
import { adminApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { AdminLayout } from '../../components/AdminLayout';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';

export function AdminReportsPage() {
  const [reports, setReports] = useState([]);
  const [reportType, setReportType] = useState('BOOKINGS');
  const [format, setFormat] = useState('CSV');
  const [range, setRange] = useState('30d');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const list = await adminApi.listReports();
      setReports(list);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setGenerating(true);
    setError('');
    try {
      await adminApi.generateReport({ reportType, format, filters: { range } });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = async (r) => {
    try {
      const res = await adminApi.downloadReportBlob(r._id);
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${r.reportId}_${r.reportType}.${r.format.toLowerCase()}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AdminLayout>
      <h1 className="text-2xl font-extrabold text-navy-900 flex items-center gap-2">
        <FileSpreadsheet className="h-6 w-6 text-royal-600" />
        Centralized Reports &amp; Exports (PDF / CSV / Excel)
      </h1>
      <ErrorBanner message={error} />

      <form onSubmit={handleGenerate} className="card-surface p-5 grid sm:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Report Type</label>
          <select value={reportType} onChange={(e) => setReportType(e.target.value)} className="input-field text-xs">
            {['BOOKINGS', 'PASSENGERS', 'OCCUPANCY', 'WAITING_LIST', 'COMPLAINTS', 'FOOD_ORDERS', 'ASSISTANCE', 'REVENUE', 'AI_PREDICTIONS'].map((t) => (
              <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Format</label>
          <select value={format} onChange={(e) => setFormat(e.target.value)} className="input-field text-xs">
            <option value="CSV">CSV (.csv)</option>
            <option value="XLSX">Excel (.xlsx)</option>
            <option value="PDF">PDF (.pdf)</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Date Window</label>
          <select value={range} onChange={(e) => setRange(e.target.value)} className="input-field text-xs">
            <option value="today">Today</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
          </select>
        </div>
        <button type="submit" disabled={generating} className="btn-primary py-2.5 text-xs">
          {generating ? 'Generating...' : 'Generate Report'}
        </button>
      </form>

      <div className="card-surface overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
              <th className="p-3">Report ID</th>
              <th className="p-3">Title</th>
              <th className="p-3">Format</th>
              <th className="p-3">Rows</th>
              <th className="p-3 text-right">Download</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {reports.map((r) => (
              <tr key={r._id}>
                <td className="p-3 font-mono font-bold text-navy-900">{r.reportId}</td>
                <td className="p-3 font-semibold">{r.title}</td>
                <td className="p-3 font-mono">{r.format}</td>
                <td className="p-3">{r.recordCount}</td>
                <td className="p-3 text-right">
                  <button type="button" onClick={() => handleDownload(r)} className="btn-secondary py-1 text-xs">
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminLayout>
  );
}

export function AdminStaffPage() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const res = await adminApi.listPassengers({});
      setUsers(res.users || []);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const changeRole = async (u, role, adminRole) => {
    try {
      await adminApi.updateUserRole(u._id, { role, adminRole });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AdminLayout>
      <h1 className="text-2xl font-extrabold text-navy-900">Admin &amp; Staff Role Assignment</h1>
      <ErrorBanner message={error} />
      <div className="card-surface overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
              <th className="p-3">User</th>
              <th className="p-3">Email</th>
              <th className="p-3">Primary Role</th>
              <th className="p-3">Admin Specialization</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u._id}>
                <td className="p-3 font-bold text-navy-900">{u.fullName}</td>
                <td className="p-3">{u.email}</td>
                <td className="p-3">
                  <select
                    value={u.role}
                    onChange={(e) => changeRole(u, e.target.value, e.target.value === 'ADMIN' ? 'ANALYTICS_VIEWER' : 'NONE')}
                    className="input-field w-auto py-1 text-xs"
                  >
                    <option value="PASSENGER">PASSENGER</option>
                    <option value="STAFF">STAFF</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </td>
                <td className="p-3">
                  {u.role === 'ADMIN' ? (
                    <select
                      value={u.adminRole || 'SUPER_ADMIN'}
                      onChange={(e) => changeRole(u, 'ADMIN', e.target.value)}
                      className="input-field w-auto py-1 text-xs"
                    >
                      {['SUPER_ADMIN', 'TRAIN_MANAGER', 'BOOKING_MANAGER', 'CUSTOMER_SUPPORT', 'FOOD_VENDOR_MANAGER', 'ANALYTICS_VIEWER'].map((ar) => (
                        <option key={ar} value={ar}>{ar}</option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminLayout>
  );
}

export function AdminRolesPage() {
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi
      .listRoles()
      .then((list) => setRoles(list))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AdminLayout>
      <h1 className="text-2xl font-extrabold text-navy-900 flex items-center gap-2">
        <Shield className="h-6 w-6 text-royal-600" />
        Role &amp; Permission Matrix
      </h1>
      <ErrorBanner message={error} />
      {loading ? (
        <LoadingState />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {roles.map((r) => (
            <div key={r._id} className="card-surface p-5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="font-bold text-sm text-navy-900">{r.name}</span>
                <span className="font-mono bg-navy-900 text-white px-2 py-0.5 rounded">{r.code}</span>
              </div>
              <p className="text-slate-600">{r.description}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {r.permissions.map((p) => (
                  <span key={p} className="rounded bg-royal-50 border border-royal-200 px-2 py-0.5 font-mono text-[10px] text-royal-800">
                    {p}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}

export function AdminSystemMonitoringPage() {
  const [health, setHealth] = useState(null);
  const [errors, setErrors] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [h, e] = await Promise.all([adminApi.getSystemHealth(), adminApi.listSystemLogs()]);
      setHealth(h);
      setErrors(e.errors || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <AdminLayout>
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-extrabold text-navy-900 flex items-center gap-2">
          <Activity className="h-6 w-6 text-royal-600" />
          System Health &amp; Error Logs
        </h1>
        <button type="button" onClick={load} className="btn-secondary py-1.5 text-xs">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>
      {loading ? (
        <LoadingState />
      ) : health ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card-surface p-4 text-xs">
              <p className="text-slate-500">Node Backend</p>
              <p className="text-xl font-extrabold text-emerald-700 mt-1">{health.nodeService}</p>
              <p className="text-slate-500 mt-0.5">Uptime: {health.uptimeSeconds}s</p>
            </div>
            <div className="card-surface p-4 text-xs">
              <p className="text-slate-500">MongoDB</p>
              <p className="text-xl font-extrabold text-navy-900 mt-1 uppercase">{health.database?.status}</p>
              <p className="text-slate-500 mt-0.5">{health.database?.name}</p>
            </div>
            <div className="card-surface p-4 text-xs">
              <p className="text-slate-500">Python AI Service</p>
              <p className="text-xl font-extrabold text-royal-700 mt-1">{health.aiService?.status}</p>
            </div>
            <div className="card-surface p-4 text-xs">
              <p className="text-slate-500">Memory RSS</p>
              <p className="text-xl font-extrabold font-mono text-navy-900 mt-1">{health.memoryRssMb} MB</p>
            </div>
          </div>

          <div className="card-surface p-5 space-y-2">
            <h2 className="text-sm font-bold text-navy-900">Recent API Error Logs ({errors.length})</h2>
            {errors.length === 0 ? (
              <p className="text-xs text-slate-500">No API errors recorded.</p>
            ) : (
              errors.map((err) => (
                <div key={err._id} className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2 text-xs flex justify-between gap-2">
                  <span>
                    <strong className="font-mono text-rose-700">{err.statusCode}</strong> {err.method} {err.path} — {err.message}
                  </span>
                  <span className="text-slate-400 shrink-0">{new Date(err.createdAt).toLocaleTimeString()}</span>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </AdminLayout>
  );
}

export function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [module, setModule] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminApi.listAuditLogs({ module });
      setLogs(res.logs || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [module]);

  return (
    <AdminLayout>
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-2xl font-extrabold text-navy-900">Administrative Audit Logs</h1>
        <select value={module} onChange={(e) => setModule(e.target.value)} className="input-field w-auto text-xs">
          <option value="">All Modules</option>
          {['TRAINS', 'PASSENGERS', 'BOOKINGS', 'SUPPORT', 'VENDORS', 'REPORTS', 'ROLES'].map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </div>
      {loading ? (
        <LoadingState />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                <th className="p-3">Actor</th>
                <th className="p-3">Module</th>
                <th className="p-3">Action</th>
                <th className="p-3">Status</th>
                <th className="p-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l._id}>
                  <td className="p-3 font-semibold">{l.actorEmail} ({l.actorRole})</td>
                  <td className="p-3 font-mono">{l.module}</td>
                  <td className="p-3 font-bold text-navy-900">{l.action}</td>
                  <td className="p-3"><StatusBadge status={l.status === 'SUCCESS' ? 'CONFIRMED' : 'FAILED'} /></td>
                  <td className="p-3 text-slate-500">{new Date(l.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminLayout>
  );
}

export function AdminSettingsPage() {
  const { user } = useAuth();
  return (
    <AdminLayout>
      <h1 className="text-2xl font-extrabold text-navy-900">Admin Profile &amp; Governance Settings</h1>
      <div className="card-surface p-6 space-y-4 text-sm">
        <p><strong>Administrator:</strong> {user?.fullName}</p>
        <p><strong>Email:</strong> {user?.email}</p>
        <p><strong>Role:</strong> {user?.adminRole && user?.adminRole !== 'NONE' ? user.adminRole : 'SUPER_ADMIN'}</p>
        <div>
          <p className="font-bold text-xs uppercase text-slate-500 mb-2">Active Permissions</p>
          <div className="flex flex-wrap gap-1.5">
            {(user?.effectivePermissions || []).map((p) => (
              <span key={p} className="rounded bg-royal-50 border border-royal-200 px-2.5 py-1 font-mono text-[11px] text-royal-800">
                {p}
              </span>
            ))}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
