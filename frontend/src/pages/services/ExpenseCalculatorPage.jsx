import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calculator, Download, History, Save } from 'lucide-react';
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { servicesApi, trainsApi } from '../../api/endpoints';
import { ErrorBanner } from '../../components/ErrorBanner';

function tomorrowDate() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

const COLORS = ['#1D4ED8', '#10B981', '#F59E0B', '#0A192F', '#64748B'];

export function ExpenseCalculatorPage() {
  const [stations, setStations] = useState([]);
  const [form, setForm] = useState({
    sourceCode: 'BPL',
    destinationCode: 'NGP',
    journeyDate: tomorrowDate(),
    passengersCount: 2,
    budgetLimit: 5000,
    estimated: { ticket: 1200, food: 500, hotel: 1500, localTransport: 300, other: 200 },
    actual: { ticket: 1200, food: 300, hotel: 0, localTransport: 150, other: 0 },
    notes: '',
  });
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    trainsApi.listStations().then(setStations).catch(() => {});
  }, []);

  const totalEstimated = useMemo(
    () => Object.values(form.estimated).reduce((a, b) => a + Number(b || 0), 0),
    [form.estimated]
  );
  const totalActual = useMemo(
    () => Object.values(form.actual).reduce((a, b) => a + Number(b || 0), 0),
    [form.actual]
  );
  const perPerson = Math.round(totalEstimated / Math.max(1, Number(form.passengersCount || 1)));
  const budgetPct = form.budgetLimit > 0 ? Math.min(100, Math.round((totalEstimated / form.budgetLimit) * 100)) : 0;

  const pieData = [
    { name: 'Ticket', value: Number(form.estimated.ticket || 0) },
    { name: 'Food', value: Number(form.estimated.food || 0) },
    { name: 'Hotel', value: Number(form.estimated.hotel || 0) },
    { name: 'Local Transport', value: Number(form.estimated.localTransport || 0) },
    { name: 'Other', value: Number(form.estimated.other || 0) },
  ].filter((d) => d.value > 0);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSavedMsg('');
    try {
      await servicesApi.createExpense(form);
      setSavedMsg('Travel expense estimate saved to your Expense History.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const downloadReport = () => {
    const csv = [
      'Category,Estimated (INR),Actual (INR)',
      `Ticket,${form.estimated.ticket},${form.actual.ticket}`,
      `Food,${form.estimated.food},${form.actual.food}`,
      `Hotel,${form.estimated.hotel},${form.actual.hotel}`,
      `Local Transport,${form.estimated.localTransport},${form.actual.localTransport}`,
      `Other,${form.estimated.other},${form.actual.other}`,
      `TOTAL,${totalEstimated},${totalActual}`,
      `Per Passenger Share (${form.passengersCount} pax),${perPerson},-`,
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ticket-orbit-expense-${form.sourceCode}-${form.destinationCode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-navy-900">Smart Travel Expense Calculator</h1>
          <p className="text-sm text-slate-600 mt-1">
            Plan estimated vs actual expenses, split costs across group members, and export reports.
          </p>
        </div>
        <div className="flex gap-2.5 self-start">
          <Link to="/services/expenses/history" className="btn-secondary text-xs">
            <History className="h-4 w-4 text-royal-600" />
            Expense History
          </Link>
          <button type="button" onClick={downloadReport} className="btn-secondary text-xs">
            <Download className="h-4 w-4 text-royal-600" />
            Download CSV
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />
      {savedMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-900">
          {savedMsg}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleSave} className="lg:col-span-7 card-surface p-6 space-y-5">
          <h2 className="text-base font-bold text-navy-900 flex items-center gap-2">
            <Calculator className="h-5 w-5 text-royal-600" />
            Trip &amp; Category Breakdown (Estimates)
          </h2>

          <div className="grid sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">From</label>
              <select
                value={form.sourceCode}
                onChange={(e) => setForm({ ...form, sourceCode: e.target.value })}
                className="input-field"
              >
                {stations.map((s) => (
                  <option key={s.code} value={s.code}>{s.code}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">To</label>
              <select
                value={form.destinationCode}
                onChange={(e) => setForm({ ...form, destinationCode: e.target.value })}
                className="input-field"
              >
                {stations.map((s) => (
                  <option key={s.code} value={s.code}>{s.code}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Date</label>
              <input
                type="date"
                value={form.journeyDate}
                onChange={(e) => setForm({ ...form, journeyDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Passengers</label>
              <input
                type="number"
                min={1}
                max={20}
                value={form.passengersCount}
                onChange={(e) => setForm({ ...form, passengersCount: Number(e.target.value) })}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs font-bold uppercase text-slate-500 pt-2 border-t border-slate-100">
            <span>Category</span>
            <span>Estimated (₹)</span>
            <span>Actual (₹)</span>
          </div>

          {[
            ['ticket', 'Ticket Fare'],
            ['food', 'Food & Beverages'],
            ['hotel', 'Hotel / Stay'],
            ['localTransport', 'Local Transport'],
            ['other', 'Miscellaneous'],
          ].map(([key, label]) => (
            <div key={key} className="grid grid-cols-3 gap-3 items-center">
              <span className="text-sm font-semibold text-navy-900">{label}</span>
              <input
                type="number"
                min={0}
                value={form.estimated[key]}
                onChange={(e) =>
                  setForm({ ...form, estimated: { ...form.estimated, [key]: Number(e.target.value) } })
                }
                className="input-field font-mono"
              />
              <input
                type="number"
                min={0}
                value={form.actual[key]}
                onChange={(e) =>
                  setForm({ ...form, actual: { ...form.actual, [key]: Number(e.target.value) } })
                }
                className="input-field font-mono"
              />
            </div>
          ))}

          <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Target Budget Limit (₹)</label>
              <input
                type="number"
                min={0}
                value={form.budgetLimit}
                onChange={(e) => setForm({ ...form, budgetLimit: Number(e.target.value) })}
                className="input-field font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Notes</label>
              <input
                type="text"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Optional trip notes"
                className="input-field"
              />
            </div>
          </div>

          <button type="submit" disabled={saving} className="btn-primary w-full py-3">
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Expense Estimate'}
          </button>
        </form>

        {/* Summary & Pie Chart */}
        <div className="lg:col-span-5 space-y-5">
          <div className="card-surface p-6 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-navy-900 p-4 text-white">
                <p className="text-[11px] text-royal-300 uppercase font-bold">Total Estimated</p>
                <p className="text-2xl font-extrabold font-mono mt-1">₹{totalEstimated}</p>
              </div>
              <div className="rounded-xl bg-royal-50 border border-royal-200 p-4">
                <p className="text-[11px] text-royal-700 uppercase font-bold">Per Person Split</p>
                <p className="text-2xl font-extrabold font-mono text-navy-900 mt-1">₹{perPerson}</p>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
              <div className="flex justify-between text-xs font-semibold">
                <span>Actual vs Estimated</span>
                <span className="font-mono">₹{totalActual} / ₹{totalEstimated}</span>
              </div>
              <div className="flex justify-between text-xs font-semibold">
                <span>Budget Utilization ({budgetPct}%)</span>
                <span className="font-mono">Limit ₹{form.budgetLimit}</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    totalEstimated > form.budgetLimit ? 'bg-rose-600' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${budgetPct}%` }}
                />
              </div>
            </div>

            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" outerRadius={80} label>
                    {pieData.map((_, idx) => (
                      <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
