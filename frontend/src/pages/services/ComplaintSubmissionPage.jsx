import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, FileWarning, Upload } from 'lucide-react';
import { bookingsApi, servicesApi } from '../../api/endpoints';
import { ErrorBanner } from '../../components/ErrorBanner';

const CATEGORIES = [
  'Train Delay',
  'Cleanliness',
  'Food Quality',
  'Staff Behaviour',
  'Seat or Coach Issue',
  'Booking Issue',
  'Other',
];

export function ComplaintSubmissionPage() {
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [category, setCategory] = useState('Cleanliness');
  const [bookingId, setBookingId] = useState('');
  const [description, setDescription] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    bookingsApi.listMyBookings().then(setBookings).catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('category', category);
      formData.append('description', description);
      if (bookingId) formData.append('bookingId', bookingId);
      if (imageFile) formData.append('image', imageFile);

      await servicesApi.createComplaint(formData);
      navigate('/services/complaints');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link to="/services/complaints" className="inline-flex items-center gap-1.5 text-xs font-bold text-royal-600 hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to My Complaints
      </Link>

      <div className="card-surface p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600">
            <FileWarning className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-navy-900">Submit Passenger Complaint</h1>
            <p className="text-xs text-slate-500">Demo complaint tracking system (not connected to official rail grievance portals)</p>
          </div>
        </div>

        <ErrorBanner message={error} />

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-field">
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
              Related Booking (Optional)
            </label>
            <select value={bookingId} onChange={(e) => setBookingId(e.target.value)} className="input-field">
              <option value="">General / No specific booking</option>
              {bookings.map((b) => (
                <option key={b._id} value={b._id}>
                  PNR {b.pnr} • {b.fromStationCode} → {b.toStationCode} ({b.journeyDate})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Description</label>
            <textarea
              required
              minLength={10}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the issue clearly..."
              className="input-field"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
              Attach Photo (Optional • JPEG/PNG/WebP max 2MB)
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs text-slate-600 cursor-pointer hover:border-royal-400">
              <Upload className="h-4 w-4 text-royal-600" />
              <span>{imageFile ? imageFile.name : 'Choose an image file...'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
            {submitting ? 'Submitting...' : 'Submit Complaint'}
          </button>
        </form>
      </div>
    </div>
  );
}
