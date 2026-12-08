import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogIn, Loader2, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ErrorBanner } from '../components/ErrorBanner';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login({ email, password });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = () => {
    setEmail('demo@ticketorbit.dev');
    setPassword('Orbit@2026');
  };

  const fillAdmin = () => {
    setEmail('admin@ticketorbit.dev');
    setPassword('Admin@2026');
  };

  const fillStaff = () => {
    setEmail('staff@ticketorbit.dev');
    setPassword('Staff@2026');
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="card-surface p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="rounded-xl bg-navy-900 p-2.5 text-white">
            <LogIn className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-navy-900">Sign In to Ticket Orbit</h1>
            <p className="text-xs text-slate-500">Access your bookings, waitlist &amp; seat upgrades</p>
          </div>
        </div>

        <div className="mb-4 rounded-xl border border-royal-200 bg-royal-50/70 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs text-navy-900">
              <p className="font-bold flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-royal-600" />
                Demo Passenger
              </p>
              <p className="text-slate-600">demo@ticketorbit.dev / Orbit@2026</p>
            </div>
            <button
              type="button"
              onClick={fillDemo}
              className="rounded-lg bg-royal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-royal-700 shrink-0"
            >
              Fill Passenger
            </button>
          </div>
          <div className="border-t border-royal-200/70 pt-2 flex items-center justify-between gap-2">
            <div className="text-xs text-navy-900">
              <p className="font-bold">Demo AI Admin</p>
              <p className="text-slate-600">admin@ticketorbit.dev / Admin@2026</p>
            </div>
            <button
              type="button"
              onClick={fillAdmin}
              className="rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800 shrink-0"
            >
              Fill Admin
            </button>
          </div>
          <div className="border-t border-royal-200/70 pt-2 flex items-center justify-between gap-2">
            <div className="text-xs text-navy-900">
              <p className="font-bold">Demo Station Staff</p>
              <p className="text-slate-600">staff@ticketorbit.dev / Staff@2026</p>
            </div>
            <button
              type="button"
              onClick={fillStaff}
              className="rounded-lg bg-slate-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 shrink-0"
            >
              Fill Staff
            </button>
          </div>
        </div>

        <div className="mb-4">
          <ErrorBanner message={error} />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="demo@ticketorbit.dev"
              className="input-field"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input-field"
            />
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full py-3">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Sign In
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-600">
          New to Ticket Orbit?{' '}
          <Link to="/register" className="font-semibold text-royal-600 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
