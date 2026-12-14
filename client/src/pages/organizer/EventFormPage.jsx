import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Save, AlertTriangle, ArrowLeft } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../../components/LoadingSpinner';
import {
  EVENT_CATEGORIES,
  EVENT_SCOPES,
  REGISTRATION_TYPES,
  YEARS,
  formatDateInput,
} from '../../utils/constants';

export default function EventFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();

  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [existingStatus, setExistingStatus] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');

  const [form, setForm] = useState({
    title: '',
    description: '',
    department: user?.department?._id || user?.department || '',
    category: 'Technical',
    eventScope: 'Inter-department',
    eventDate: '',
    startTime: '09:30 AM',
    endTime: '04:30 PM',
    registrationDeadline: '',
    venue: '',
    eligibilityCriteria: 'Open to all eligible students',
    eligibleDepartments: [],
    eligibleYears: [],
    maxCapacity: 100,
    registrationFee: 0,
    posterUrl: '',
    registrationType: 'individual',
    minTeamSize: 1,
    maxTeamSize: 4,
    externalRegistrationUrl: '',
    registrationInstructions: '',
  });

  useEffect(() => {
    api
      .get('/departments')
      .then(({ data }) => {
        const list = data.departments || [];
        setDepartments(list);
        if (!isEdit && !form.department && list.length > 0) {
          setForm((p) => ({
            ...p,
            department: user?.department?._id || user?.department || list[0]._id,
          }));
        }
      })
      .catch(() => {});
  }, [isEdit, user?.department]);

  useEffect(() => {
    if (!isEdit) return;
    let active = true;
    api
      .get(`/events/${id}`)
      .then(({ data }) => {
        if (!active) return;
        const ev = data.event;
        setExistingStatus(ev.status);
        setRejectionReason(ev.rejectionReason || '');
        setForm({
          title: ev.title || '',
          description: ev.description || '',
          department: ev.department?._id || ev.department || '',
          category: ev.category || 'Technical',
          eventScope: ev.eventScope || 'Inter-department',
          eventDate: formatDateInput(ev.eventDate),
          startTime: ev.startTime || '',
          endTime: ev.endTime || '',
          registrationDeadline: formatDateInput(ev.registrationDeadline),
          venue: ev.venue || '',
          eligibilityCriteria: ev.eligibilityCriteria || '',
          eligibleDepartments: (ev.eligibleDepartments || []).map((d) => d._id || d),
          eligibleYears: ev.eligibleYears || [],
          maxCapacity: ev.maxCapacity || 100,
          registrationFee: ev.registrationFee || 0,
          posterUrl: ev.posterUrl || '',
          registrationType: ev.registrationType || 'individual',
          minTeamSize: ev.minTeamSize || 1,
          maxTeamSize: ev.maxTeamSize || 4,
          externalRegistrationUrl: ev.externalRegistrationUrl || '',
          registrationInstructions: ev.registrationInstructions || '',
        });
      })
      .catch((err) => {
        toast.error(getApiErrorMessage(err, 'Failed to load event.'));
        navigate('/organizer/events');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, isEdit, navigate]);

  const toggleArrayValue = (field, val) => {
    setForm((prev) => {
      const exists = prev[field].includes(val);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((x) => x !== val) : [...prev[field], val],
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (new Date(form.registrationDeadline) > new Date(form.eventDate)) {
      toast.error('Registration deadline cannot be after the event date.');
      return;
    }
    try {
      setSubmitting(true);
      const payload = {
        ...form,
        maxCapacity: Number(form.maxCapacity),
        registrationFee: Number(form.registrationFee),
        minTeamSize: Number(form.minTeamSize),
        maxTeamSize: Number(form.maxTeamSize),
        resubmit: existingStatus === 'Rejected',
      };

      if (isEdit) {
        const { data } = await api.put(`/events/${id}`, payload);
        toast.success(data.message || 'Event updated.');
      } else {
        const { data } = await api.post('/events', payload);
        toast.success(data.message || 'Event created and submitted for approval.');
      }

      navigate(user?.role === 'admin' ? '/admin/events' : '/organizer/events');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save event.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading event form..." />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-600"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {isEdit ? 'Edit Event' : 'Create New Event'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isEdit
              ? 'Update event details. Revised rejected events are automatically resubmitted for approval.'
              : 'Submitted events go to Campus Admins for review and approval.'}
          </p>
        </div>
      </div>

      {existingStatus === 'Rejected' && rejectionReason && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <p className="font-bold">Event Rejected — Revision Needed</p>
            <p className="mt-0.5 text-xs">{rejectionReason}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="card-surface space-y-6 p-6 sm:p-8">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">Event Title *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g., National AI & Robotics Symposium 2026"
              className="input-field mt-1.5"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">Description *</label>
            <textarea
              rows={4}
              required
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Describe the event agenda, speakers, prizes, and rules..."
              className="input-field mt-1.5"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Department *</label>
            <select
              required
              disabled={user?.role === 'organizer'}
              value={form.department}
              onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
              className="input-field mt-1.5"
            >
              {departments.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.code} — {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Category *</label>
            <select
              required
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              className="input-field mt-1.5"
            >
              {EVENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Event Scope *</label>
            <select
              required
              value={form.eventScope}
              onChange={(e) => setForm((p) => ({ ...p, eventScope: e.target.value }))}
              className="input-field mt-1.5"
            >
              {EVENT_SCOPES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Venue *</label>
            <input
              type="text"
              required
              value={form.venue}
              onChange={(e) => setForm((p) => ({ ...p, venue: e.target.value }))}
              placeholder="e.g., Main Auditorium"
              className="input-field mt-1.5"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Event Date *</label>
            <input
              type="date"
              required
              value={form.eventDate}
              onChange={(e) => setForm((p) => ({ ...p, eventDate: e.target.value }))}
              className="input-field mt-1.5"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Registration Deadline *
            </label>
            <input
              type="date"
              required
              value={form.registrationDeadline}
              onChange={(e) => setForm((p) => ({ ...p, registrationDeadline: e.target.value }))}
              className="input-field mt-1.5"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Start Time *</label>
            <input
              type="text"
              required
              value={form.startTime}
              onChange={(e) => setForm((p) => ({ ...p, startTime: e.target.value }))}
              placeholder="09:30 AM"
              className="input-field mt-1.5"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">End Time *</label>
            <input
              type="text"
              required
              value={form.endTime}
              onChange={(e) => setForm((p) => ({ ...p, endTime: e.target.value }))}
              placeholder="04:30 PM"
              className="input-field mt-1.5"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Max Capacity *</label>
            <input
              type="number"
              required
              min={1}
              value={form.maxCapacity}
              onChange={(e) => setForm((p) => ({ ...p, maxCapacity: e.target.value }))}
              className="input-field mt-1.5"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Registration Fee (₹, 0 for Free)
            </label>
            <input
              type="number"
              min={0}
              value={form.registrationFee}
              onChange={(e) => setForm((p) => ({ ...p, registrationFee: e.target.value }))}
              className="input-field mt-1.5"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Registration Type *
            </label>
            <select
              value={form.registrationType}
              onChange={(e) => setForm((p) => ({ ...p, registrationType: e.target.value }))}
              className="input-field mt-1.5"
            >
              {REGISTRATION_TYPES.map((rt) => (
                <option key={rt.value} value={rt.value}>
                  {rt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Poster Image URL (Optional)
            </label>
            <input
              type="url"
              value={form.posterUrl}
              onChange={(e) => setForm((p) => ({ ...p, posterUrl: e.target.value }))}
              placeholder="https://..."
              className="input-field mt-1.5"
            />
          </div>

          {(form.registrationType === 'team' || form.registrationType === 'both') && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Min Team Size</label>
                <input
                  type="number"
                  min={1}
                  value={form.minTeamSize}
                  onChange={(e) => setForm((p) => ({ ...p, minTeamSize: e.target.value }))}
                  className="input-field mt-1.5"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Max Team Size</label>
                <input
                  type="number"
                  min={1}
                  value={form.maxTeamSize}
                  onChange={(e) => setForm((p) => ({ ...p, maxTeamSize: e.target.value }))}
                  className="input-field mt-1.5"
                />
              </div>
            </>
          )}

          {(form.registrationType === 'external' || form.eventScope === 'External') && (
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                External Registration URL *
              </label>
              <input
                type="url"
                required
                value={form.externalRegistrationUrl}
                onChange={(e) =>
                  setForm((p) => ({ ...p, externalRegistrationUrl: e.target.value }))
                }
                placeholder="https://external-portal.org/register"
                className="input-field mt-1.5"
              />
            </div>
          )}

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              Eligibility Criteria Summary
            </label>
            <input
              type="text"
              value={form.eligibilityCriteria}
              onChange={(e) => setForm((p) => ({ ...p, eligibilityCriteria: e.target.value }))}
              className="input-field mt-1.5"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              Eligible Departments (Leave all unchecked for open to all)
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {departments.map((d) => {
                const checked = form.eligibleDepartments.includes(d._id);
                return (
                  <button
                    key={d._id}
                    type="button"
                    onClick={() => toggleArrayValue('eligibleDepartments', d._id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      checked
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {d.code}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              Eligible Academic Years (Leave unchecked for all years)
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {YEARS.map((y) => {
                const checked = form.eligibleYears.includes(y);
                return (
                  <button
                    key={y}
                    type="button"
                    onClick={() => toggleArrayValue('eligibleYears', y)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      checked
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    Year {y}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              Registration Instructions (Optional)
            </label>
            <textarea
              rows={2}
              value={form.registrationInstructions}
              onChange={(e) =>
                setForm((p) => ({ ...p, registrationInstructions: e.target.value }))
              }
              placeholder="Bring student ID, laptop, etc."
              className="input-field mt-1.5"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">
          <button type="button" onClick={() => navigate(-1)} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="btn-primary">
            <Save className="h-4 w-4" />
            {submitting
              ? 'Saving...'
              : existingStatus === 'Rejected'
              ? 'Revise & Resubmit'
              : isEdit
              ? 'Update Event'
              : 'Submit Event for Approval'}
          </button>
        </div>
      </form>
    </div>
  );
}
