import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ImagePlus, ShieldCheck } from 'lucide-react';
import { createLostFoundReport, uploadFile } from '../services/campusStore';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { validateImageFile } from '../utils/validation';
import ErrorBanner from '../components/ErrorBanner';

const CATEGORIES = [
  'Electronics',
  'ID & Cards',
  'Books & Notes',
  'Personal Items',
  'Keys & Wallets',
  'Bags & Apparel',
  'Other',
];

export default function CreateLostFoundPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [form, setForm] = useState({
    type: searchParams.get('type') === 'found' ? 'found' : 'lost',
    itemName: '',
    description: '',
    date: new Date().toISOString().slice(0, 10),
    location: '',
    category: 'Electronics',
    contactMethod: 'Campus email relay (protected)',
  });
  const [photoFile, setPhotoFile] = useState(null);
  const [uploadPct, setUploadPct] = useState(0);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function handlePhoto(e) {
    setError('');
    const file = e.target.files?.[0];
    if (!file) {
      setPhotoFile(null);
      return;
    }
    const err = validateImageFile(file, 5);
    if (err) {
      setError(err);
      setPhotoFile(null);
      return;
    }
    setPhotoFile(file);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!form.itemName.trim() || !form.description.trim() || !form.location.trim()) {
      setError('Item name, description, and campus location are required.');
      return;
    }
    if (!form.contactMethod.trim()) {
      setError('Please provide a safe contact method or pickup desk instruction.');
      return;
    }

    setSubmitting(true);
    try {
      let photoUrl = '';
      if (photoFile) {
        const uploaded = await uploadFile(
          photoFile,
          `lost-found/${user.uid}`,
          (pct) => setUploadPct(pct)
        );
        photoUrl = uploaded.url;
      }
      await createLostFoundReport({ ...form, photoUrl }, user);
      showToast(
        `${form.type === 'lost' ? 'Lost' : 'Found'} item report submitted successfully.`
      );
      navigate('/lost-found');
    } catch (err) {
      setError(err?.message || 'Could not submit report.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-5">
      <Link
        to="/lost-found"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-campus-800"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Lost &amp; Found
      </Link>

      <div>
        <h1 className="font-display text-2xl font-bold text-campus-900">
          Create Lost &amp; Found Report
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Describe the item clearly so possible-match clues can surface helpful leads.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
        <ShieldCheck className="h-4 w-4 shrink-0 text-tealaccent-700 mt-0.5" />
        <span>
          <strong>Privacy reminder:</strong> Do not enter personal phone numbers, home addresses, or
          ID card numbers in public descriptions. Use a campus desk or email relay instead.
        </span>
      </div>

      <div className="card p-6">
        {error && (
          <div className="mb-4">
            <ErrorBanner message={error} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Report Type */}
          <div>
            <span className="label-text">Report Type</span>
            <div className="grid grid-cols-2 gap-3">
              {[
                { value: 'lost', label: 'I Lost an Item' },
                { value: 'found', label: 'I Found an Item' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setForm({ ...form, type: opt.value })}
                  className={`rounded-md border px-4 py-2.5 text-sm font-medium transition-colors ${
                    form.type === opt.value
                      ? 'border-campus-800 bg-campus-800 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="lf-name" className="label-text">
              Item Name
            </label>
            <input
              id="lf-name"
              type="text"
              required
              value={form.itemName}
              onChange={(e) => setForm({ ...form, itemName: e.target.value })}
              placeholder="e.g. Black Casio Scientific Calculator"
              className="input-field"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="lf-category" className="label-text">
                Category
              </label>
              <select
                id="lf-category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="input-field"
              >
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="lf-date" className="label-text">
                Date {form.type === 'lost' ? 'Lost' : 'Found'}
              </label>
              <input
                id="lf-date"
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label htmlFor="lf-location" className="label-text">
              Campus Location
            </label>
            <input
              id="lf-location"
              type="text"
              required
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="e.g. Lecture Hall 204, Block B"
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="lf-desc" className="label-text">
              Description &amp; Identifying Details
            </label>
            <textarea
              id="lf-desc"
              rows={4}
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Color, brand, pouch, stickers, or approximate time..."
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="lf-contact" className="label-text">
              Safe Contact Method / Pickup Location
            </label>
            <input
              id="lf-contact"
              type="text"
              required
              value={form.contactMethod}
              onChange={(e) => setForm({ ...form, contactMethod: e.target.value })}
              placeholder="e.g. Collect at Department Office Desk (ID required)"
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="lf-photo" className="label-text">
              Optional Photo (max 5 MB)
            </label>
            <label
              htmlFor="lf-photo"
              className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-sm text-slate-600 hover:bg-slate-100"
            >
              <ImagePlus className="h-4 w-4" />
              {photoFile ? photoFile.name : 'Choose an image file (PNG, JPG, WebP)'}
              <input
                id="lf-photo"
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={handlePhoto}
              />
            </label>
            {submitting && photoFile && uploadPct > 0 && uploadPct < 100 && (
              <p className="mt-1 text-xs text-slate-500">Uploading photo: {uploadPct}%</p>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Link to="/lost-found" className="btn-secondary">
              Cancel
            </Link>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
