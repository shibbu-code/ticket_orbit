import { useState } from 'react';
import { CheckCircle2, Save, UserCircle } from 'lucide-react';
import { authApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { ErrorBanner } from '../components/ErrorBanner';

export function ProfilePage() {
  const { user, updateProfileState } = useAuth();
  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    age: user?.age || '',
    gender: user?.gender || 'PREFER_NOT_TO_SAY',
    idProofType: user?.idProofType || 'NONE',
    idProofNumber: user?.idProofNumber || '',
    preferredBerth: user?.preferredBerth || 'ANY',
    autoUpgradeOptIn: user?.preferences?.autoUpgradeOptIn !== false,
    notificationsEnabled: user?.preferences?.notificationsEnabled !== false,
  });
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSavedMsg('');
    try {
      const updated = await authApi.updateProfile({
        fullName: form.fullName,
        phone: form.phone,
        age: form.age ? Number(form.age) : undefined,
        gender: form.gender,
        idProofType: form.idProofType,
        idProofNumber: form.idProofNumber,
        preferredBerth: form.preferredBerth,
        preferences: {
          autoUpgradeOptIn: form.autoUpgradeOptIn,
          notificationsEnabled: form.notificationsEnabled,
        },
      });
      updateProfileState(updated);
      setSavedMsg('Profile preferences updated successfully.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex items-center gap-3">
        <div className="rounded-2xl bg-navy-900 p-3 text-white">
          <UserCircle className="h-7 w-7" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">Passenger Profile</h1>
          <p className="text-xs text-slate-500">{user?.email}</p>
        </div>
      </div>

      <ErrorBanner message={error} />
      {savedMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {savedMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="card-surface p-6 sm:p-8 space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Phone</label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="input-field"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Age</label>
            <input
              type="number"
              min={5}
              max={120}
              value={form.age}
              onChange={(e) => setForm({ ...form, age: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Gender</label>
            <select
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
              className="input-field"
            >
              <option value="PREFER_NOT_TO_SAY">Prefer not</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Preferred Berth</label>
            <select
              value={form.preferredBerth}
              onChange={(e) => setForm({ ...form, preferredBerth: e.target.value })}
              className="input-field"
            >
              <option value="ANY">Any</option>
              <option value="LB">Lower (LB)</option>
              <option value="MB">Middle (MB)</option>
              <option value="UB">Upper (UB)</option>
              <option value="SL">Side Lower (SL)</option>
              <option value="WS">Window Seat (WS)</option>
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">ID Proof Type</label>
            <select
              value={form.idProofType}
              onChange={(e) => setForm({ ...form, idProofType: e.target.value })}
              className="input-field"
            >
              <option value="NONE">None</option>
              <option value="NATIONAL_ID">National ID</option>
              <option value="PASSPORT">Passport</option>
              <option value="DRIVING_LICENSE">Driving License</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">ID Proof Number</label>
            <input
              type="text"
              value={form.idProofNumber}
              onChange={(e) => setForm({ ...form, idProofNumber: e.target.value })}
              className="input-field"
            />
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.autoUpgradeOptIn}
              onChange={(e) => setForm({ ...form, autoUpgradeOptIn: e.target.checked })}
              className="rounded border-slate-300 text-royal-600 focus:ring-royal-500"
            />
            Default opt-in for Smart Seat Upgrades
          </label>
          <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.notificationsEnabled}
              onChange={(e) => setForm({ ...form, notificationsEnabled: e.target.checked })}
              className="rounded border-slate-300 text-royal-600 focus:ring-royal-500"
            />
            Enable real-time waitlist &amp; booking notifications
          </label>
        </div>

        <button type="submit" disabled={saving} className="btn-primary">
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>
    </div>
  );
}
