import { useEffect, useState } from 'react';
import { Activity, Cpu, Database, RefreshCw, ShieldAlert } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { aiApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { LoadingState } from '../components/LoadingState';
import { ErrorBanner } from '../components/ErrorBanner';
import { StatusBadge } from '../components/StatusBadge';
import { AdminLayout } from '../components/AdminLayout';

export function AdminAIPage() {
  const { user } = useAuth();
  const [metrics, setMetrics] = useState(null);
  const [historical, setHistorical] = useState(null);
  const [retraining, setRetraining] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAdminData = async () => {
    setLoading(true);
    setError('');
    try {
      const [m, h] = await Promise.all([
        aiApi.getAdminModelMetrics(),
        aiApi.getHistoricalAnalytics(),
      ]);
      setMetrics(m);
      setHistorical(h);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'ADMIN') {
      loadAdminData();
    } else {
      setLoading(false);
    }
  }, [user?.role]);

  const handleRetrain = async () => {
    setRetraining(true);
    setError('');
    try {
      await aiApi.retrainModels();
      await loadAdminData();
    } catch (err) {
      setError(err.message);
    } finally {
      setRetraining(false);
    }
  };

  if (user?.role !== 'ADMIN') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="card-surface p-8 text-center space-y-3">
          <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto" />
          <h1 className="text-xl font-extrabold text-navy-900">Administrator Access Required</h1>
          <p className="text-sm text-slate-600">
            Sign in with the demo Admin account (<strong>admin@ticketorbit.dev</strong> / <strong>Admin@2026</strong>) to view model evaluation metrics, cancellation reports, and prediction logs.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <AdminLayout>
        <LoadingState message="Loading Admin AI Analytics & ML Model Evaluation..." />
      </AdminLayout>
    );
  }

  const clfArray = Object.values(metrics?.classification_metrics || {});
  const liveDb = historical?.live_database_snapshot || {};

  return (
    <AdminLayout>
      <div className="space-y-6">
      <div className="rounded-2xl bg-navy-900 p-6 sm:p-8 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-royal-300">
            Admin AI Command &amp; Model Governance
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">
            Railway Analytics &amp; ML Model Performance
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Active Classifier: <strong>{metrics?.active_classifier_name}</strong> • Version{' '}
            {metrics?.model_version} • Last Trained:{' '}
            {metrics?.trained_at ? new Date(metrics.trained_at).toLocaleString() : 'N/A'}
          </p>
        </div>
        <button
          type="button"
          disabled={retraining}
          onClick={handleRetrain}
          className="btn-primary self-start"
        >
          <RefreshCw className={`h-4 w-4 ${retraining ? 'animate-spin' : ''}`} />
          {retraining ? 'Retraining Models...' : 'Retrain ML Models'}
        </button>
      </div>

      <ErrorBanner message={error} onRetry={loadAdminData} />

      {/* Live DB & Historical KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-5">
          <p className="text-xs font-semibold text-slate-500">Live MongoDB Bookings</p>
          <p className="text-2xl font-extrabold text-navy-900 mt-1">{liveDb.total_bookings ?? 0}</p>
          <p className="text-[11px] text-emerald-700 mt-1">
            {liveDb.active_seat_allocations ?? 0} active segment allocations
          </p>
        </div>
        <div className="card-surface p-5">
          <p className="text-xs font-semibold text-slate-500">Live Cancellation Rate</p>
          <p className="text-2xl font-extrabold text-navy-900 mt-1">
            {liveDb.live_cancellation_rate_pct ?? 0}%
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Baseline synthetic avg: {historical?.summary?.avg_cancellation_rate_pct ?? 0}%
          </p>
        </div>
        <div className="card-surface p-5">
          <p className="text-xs font-semibold text-slate-500">Prediction Logs Recorded</p>
          <p className="text-2xl font-extrabold text-navy-900 mt-1">
            {metrics?.prediction_logs_count ?? 0}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Audited in MongoDB PredictionLog</p>
        </div>
        <div className="card-surface p-5">
          <p className="text-xs font-semibold text-slate-500">Training / Test Split</p>
          <p className="text-2xl font-extrabold text-navy-900 mt-1">
            {metrics?.dataset_summary?.train_split_size ?? 0} / {metrics?.dataset_summary?.test_split_size ?? 0}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {metrics?.dataset_summary?.missing_values_imputed ?? 0} missing values imputed
          </p>
        </div>
      </div>

      {/* Classification Model Evaluation Comparison */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 card-surface p-6 space-y-4">
          <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-royal-600" />
            Classifier Evaluation Metrics (Held-Out Test Set)
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 pr-3">Model</th>
                  <th className="py-2 pr-3">Accuracy</th>
                  <th className="py-2 pr-3">Precision</th>
                  <th className="py-2 pr-3">Recall</th>
                  <th className="py-2 pr-3">F1 Score</th>
                  <th className="py-2">ROC-AUC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {clfArray.map((m) => (
                  <tr
                    key={m.model_name}
                    className={
                      m.model_name === metrics?.active_classifier_name ? 'bg-royal-50/60 font-semibold' : ''
                    }
                  >
                    <td className="py-3 pr-3 font-bold text-navy-900">
                      {m.model_name}
                      {m.model_name === metrics?.active_classifier_name && (
                        <span className="ml-2 rounded bg-royal-600 px-1.5 py-0.5 text-[10px] text-white">
                          ACTIVE
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3 font-mono">{(m.accuracy * 100).toFixed(1)}%</td>
                    <td className="py-3 pr-3 font-mono">{(m.precision * 100).toFixed(1)}%</td>
                    <td className="py-3 pr-3 font-mono">{(m.recall * 100).toFixed(1)}%</td>
                    <td className="py-3 pr-3 font-mono">{(m.f1_score * 100).toFixed(1)}%</td>
                    <td className="py-3 font-mono font-bold text-royal-700">{m.roc_auc.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 pt-2">
            {Object.values(metrics?.regression_metrics || {}).map((rm) => (
              <div key={rm.model_name} className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs">
                <p className="font-bold text-navy-900">{rm.model_name}</p>
                <p className="text-slate-600 mt-1 font-mono">
                  MAE: {rm.mae} • RMSE: {rm.rmse} • R²: {rm.r2_score}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 card-surface p-6 space-y-4">
          <h2 className="text-lg font-bold text-navy-900">Class Occupancy &amp; Clearance</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={historical?.class_breakdown || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="booking_class" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="avg_occupancy_pct" name="Avg Occupancy %" fill="#0A192F" radius={[6, 6, 0, 0]} />
                <Bar dataKey="confirmation_rate_pct" name="WL Confirmation %" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Prediction Logs */}
      <div className="card-surface p-6 space-y-4">
        <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2">
          <Activity className="h-5 w-5 text-royal-600" />
          Recent AI Prediction Audit Logs
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase">
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Route / Train</th>
                <th className="py-2 pr-3">Model</th>
                <th className="py-2 pr-3">Latency</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(metrics?.recent_prediction_logs || []).map((log) => (
                <tr key={log._id}>
                  <td className="py-2.5 pr-3 font-bold text-navy-900">{log.predictionType}</td>
                  <td className="py-2.5 pr-3">
                    {log.trainNumber || 'Multi'} • {log.sourceStation} → {log.destinationStation} ({log.bookingClass})
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-slate-600">{log.modelUsed}</td>
                  <td className="py-2.5 pr-3 font-mono">{log.latencyMs} ms</td>
                  <td className="py-2.5 pr-3">
                    <StatusBadge status={log.status === 'SUCCESS' ? 'CONFIRMED' : 'FAILED'} />
                  </td>
                  <td className="py-2.5 text-slate-500">{new Date(log.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600 flex items-center gap-2">
        <Database className="h-4 w-4 text-royal-600 shrink-0" />
        <span>{metrics?.data_disclosure}</span>
      </div>
      </div>
    </AdminLayout>
  );
}
