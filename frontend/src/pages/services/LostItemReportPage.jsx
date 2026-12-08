import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Upload } from 'lucide-react';
import { journeyApi, servicesApi, trainsApi } from '../../api/endpoints';
import { ErrorBanner } from '../../components/ErrorBanner';

export function LostItemReportPage({ fixedType = 'LOST' }) {
  const [stations, setStations] = useState([]);
  const [trains, setTrains] = useState([]);
  const [form, setForm] = useState({
    itemName: '',
    category: 'ELECTRONICS',
    description: '',
    locationStationCode: 'BPL',
    locationDetails: '',
    trainId: '',
    journeyDate: '',
  });
  const [imageFile, setImageFile] = useState(null);
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    trainsApi.listStations().then(setStations).catch(() => {});
    journeyApi.listTrains().then(setTrains).catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('reportType', fixedType);
      Object.entries(form).forEach(([k, v]) => {
        if (v) fd.append(k, v);
      });
      if (imageFile) fd.append('image', imageFile);
      const data = await servicesApi.createLostFoundReport(fd);
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link to="/services/lost-found" className="inline-flex items-center gap-1.5 text-xs font-bold text-royal-600 hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Lost &amp; Found
      </Link>

      <div className="card-surface p-6 sm:p-8 space-y-5">
        <h1 className="text-2xl font-extrabold text-navy-900">
          {fixedType === 'LOST' ? 'Report a Lost Item' : 'Report a Found Item'}
        </h1>
        <ErrorBanner message={error} />

        {result ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
              <span>
                Report <strong>{result.report.reportId}</strong> created successfully!
              </span>
            </div>
            {result.possibleMatches?.length > 0 && (
              <div className="rounded-xl border border-royal-200 bg-royal-50 p-4 space-y-2">
                <p className="text-xs font-bold uppercase text-royal-800">
                  Possible Automatic Matches Found ({result.possibleMatches.length})
                </p>
                {result.possibleMatches.map((m) => (
                  <div key={m._id} className="rounded-lg bg-white border border-slate-200 p-3 text-xs flex justify-between items-center">
                    <div>
                      <p className="font-bold text-navy-900">{m.itemName} ({m.reportId})</p>
                      <p className="text-slate-600">{m.locationStationCode} • Match Score: {m.matchScore}%</p>
                    </div>
                    {m.reportType === 'FOUND' && (
                      <Link to={`/services/lost-found/claim/${m._id}`} className="font-bold text-royal-600 hover:underline">
                        Claim →
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            )}
            <Link to="/services/lost-found" className="btn-primary inline-flex text-xs">
              View All Listings
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Item Name</label>
                <input
                  type="text"
                  required
                  value={form.itemName}
                  onChange={(e) => setForm({ ...form, itemName: e.target.value })}
                  placeholder="e.g. Wireless Headphones"
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="input-field"
                >
                  <option value="ELECTRONICS">Electronics</option>
                  <option value="LUGGAGE">Luggage</option>
                  <option value="DOCUMENTS">Documents</option>
                  <option value="WALLET_JEWELRY">Wallet / Jewelry</option>
                  <option value="CLOTHING">Clothing</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Description</label>
              <textarea
                required
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Color, brand, distinguishing features..."
                className="input-field"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Station Location</label>
                <select
                  value={form.locationStationCode}
                  onChange={(e) => setForm({ ...form, locationStationCode: e.target.value })}
                  className="input-field"
                >
                  {stations.map((s) => (
                    <option key={s.code} value={s.code}>{s.code} — {s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Train (Optional)</label>
                <select
                  value={form.trainId}
                  onChange={(e) => setForm({ ...form, trainId: e.target.value })}
                  className="input-field"
                >
                  <option value="">Station / Not train specific</option>
                  {trains.map((t) => (
                    <option key={t._id} value={t._id}>{t.trainNumber} — {t.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Location Details</label>
                <input
                  type="text"
                  value={form.locationDetails}
                  onChange={(e) => setForm({ ...form, locationDetails: e.target.value })}
                  placeholder="Platform 2 / Coach B1"
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Date</label>
                <input
                  type="date"
                  value={form.journeyDate}
                  onChange={(e) => setForm({ ...form, journeyDate: e.target.value })}
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Optional Item Photo (JPEG/PNG/WebP max 2MB)
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs text-slate-600 cursor-pointer">
                <Upload className="h-4 w-4 text-royal-600" />
                <span>{imageFile ? imageFile.name : 'Upload photo...'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
              {submitting ? 'Submitting Report...' : `Submit ${fixedType} Report`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
