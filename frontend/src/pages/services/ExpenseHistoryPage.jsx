import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calculator, Trash2 } from 'lucide-react';
import { servicesApi } from '../../api/endpoints';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';

export function ExpenseHistoryPage() {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await servicesApi.listExpenses();
      setExpenses(list);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (id) => {
    try {
      await servicesApi.deleteExpense(id);
      setExpenses((prev) => prev.filter((e) => e._id !== id));
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingState message="Loading travel expense history..." />;

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-navy-900">Expense History</h1>
          <p className="text-sm text-slate-600 mt-1">Review saved trip budgets and per-passenger splits.</p>
        </div>
        <Link to="/services/expenses/calculator" className="btn-primary text-xs self-start">
          <Calculator className="h-4 w-4" />
          New Expense Estimate
        </Link>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {expenses.length === 0 ? (
        <div className="card-surface p-10 text-center text-sm text-slate-500">
          No saved travel expenses yet.
        </div>
      ) : (
        <div className="space-y-3">
          {expenses.map((exp) => (
            <div key={exp._id} className="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-bold text-base text-navy-900">
                    {exp.sourceCode} → {exp.destinationCode}
                  </span>
                  <span className="text-xs font-mono bg-slate-100 px-2 py-0.5 rounded">{exp.journeyDate}</span>
                  <span className="text-xs text-slate-500">{exp.passengersCount} passenger(s)</span>
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  Estimated: <strong className="font-mono">₹{exp.totalEstimated}</strong> • Actual:{' '}
                  <strong className="font-mono">₹{exp.totalActual}</strong> • Per Person:{' '}
                  <strong className="font-mono text-royal-700">₹{exp.perPassengerShare}</strong>
                </p>
                {exp.notes && <p className="text-xs text-slate-500 mt-1">{exp.notes}</p>}
              </div>

              <button
                type="button"
                onClick={() => handleDelete(exp._id)}
                className="btn-secondary text-xs text-rose-600 border-rose-200 hover:bg-rose-50 self-start"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
