import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Globe, Plus, Check, X, Trash2, ExternalLink } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';
import ConfirmModal from '../../components/ConfirmModal';
import { EVENT_CATEGORIES, formatDate } from '../../utils/constants';

export default function AdminExternalEventsPage() {
  const [events, setEvents] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [reason, setReason] = useState('');

  const [form, setForm] = useState({
    organizationName: '',
    eventName: '',
    location: '',
    eventDate: '',
    registrationDeadline: '',
    category: 'Hackathon',
    externalRegistrationUrl: '',
    description: '',
    registrationMode: 'interest_and_external',
  });

  const loadExternalEvents = async () => {
    try {
      setLoading(true);
      const params = statusFilter ? `?approvalStatus=${statusFilter}` : '';
      const { data } = await api.get(`/external-events${params}`);
      setEvents(data.externalEvents || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExternalEvents();
  }, [statusFilter]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      await api.post('/external-events', form);
      toast.success('External event published.');
      setShowCreateModal(false);
      setForm({
        organizationName: '',
        eventName: '',
        location: '',
        eventDate: '',
        registrationDeadline: '',
        category: 'Hackathon',
        externalRegistrationUrl: '',
        description: '',
        registrationMode: 'interest_and_external',
      });
      await loadExternalEvents();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (id) => {
    try {
      await api.patch(`/external-events/${id}/approve`);
      toast.success('External event approved.');
      await loadExternalEvents();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleReject = async () => {
    if (!rejectTarget || !reason.trim()) {
      toast.error('Rejection reason is required.');
      return;
    }
    try {
      setSaving(true);
      await api.patch(`/external-events/${rejectTarget._id}/reject`, { reason });
      toast.success('External event rejected.');
      setRejectTarget(null);
      setReason('');
      await loadExternalEvents();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/external-events/${id}`);
      toast.success('External event deleted.');
      await loadExternalEvents();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">External Events Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Publish or approve external college & industry events before students see them.
          </p>
        </div>
        <button type="button" onClick={() => setShowCreateModal(true)} className="btn-primary text-xs">
          <Plus className="h-4 w-4" />
          Add External Event
        </button>
      </div>

      <div className="flex gap-2">
        {['', 'Pending', 'Approved', 'Rejected'].map((st) => (
          <button
            key={st || 'all'}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
              statusFilter === st
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600'
            }`}
          >
            {st || 'All'}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner label="Loading external events..." />
      ) : events.length === 0 ? (
        <EmptyState icon={Globe} title="No external events" description="Add an external event or adjust the filter." />
      ) : (
        <div className="space-y-4">
          {events.map((item) => (
            <div
              key={item._id}
              className="card-surface flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={item.approvalStatus} />
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                    {item.category}
                  </span>
                  <span className="text-xs font-semibold text-indigo-600">
                    {item.organizationName}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">{item.eventName}</h3>
                <p className="text-xs text-slate-500">
                  {formatDate(item.eventDate)} • {item.location} • Deadline:{' '}
                  {formatDate(item.registrationDeadline)}
                </p>
                <a
                  href={item.externalRegistrationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600"
                >
                  {item.externalRegistrationUrl}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="flex flex-wrap gap-2">
                {item.approvalStatus !== 'Approved' && (
                  <button
                    type="button"
                    onClick={() => handleApprove(item._id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve
                  </button>
                )}
                {item.approvalStatus !== 'Rejected' && (
                  <button
                    type="button"
                    onClick={() => {
                      setRejectTarget(item);
                      setReason('');
                    }}
                    className="btn-danger px-3 py-1.5 text-xs"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(item._id)}
                  className="btn-secondary px-3 py-1.5 text-xs text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-extrabold text-slate-900">Add External Event</h3>
            <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
              <input
                type="text"
                required
                placeholder="Organization Name *"
                value={form.organizationName}
                onChange={(e) => setForm((p) => ({ ...p, organizationName: e.target.value }))}
                className="input-field"
              />
              <input
                type="text"
                required
                placeholder="Event Name *"
                value={form.eventName}
                onChange={(e) => setForm((p) => ({ ...p, eventName: e.target.value }))}
                className="input-field"
              />
              <input
                type="text"
                required
                placeholder="Location *"
                value={form.location}
                onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                className="input-field"
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Event Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.eventDate}
                    onChange={(e) => setForm((p) => ({ ...p, eventDate: e.target.value }))}
                    className="input-field mt-1"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Reg. Deadline *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.registrationDeadline}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, registrationDeadline: e.target.value }))
                    }
                    className="input-field mt-1"
                  />
                </div>
              </div>
              <select
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                className="input-field"
              >
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="url"
                required
                placeholder="External Registration URL (https://...) *"
                value={form.externalRegistrationUrl}
                onChange={(e) =>
                  setForm((p) => ({ ...p, externalRegistrationUrl: e.target.value }))
                }
                className="input-field"
              />
              <textarea
                rows={3}
                required
                placeholder="Description *"
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                className="input-field"
              />
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Saving...' : 'Publish External Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(rejectTarget)}
        title="Reject External Event"
        message={`Enter a rejection reason for "${rejectTarget?.eventName}".`}
        confirmLabel="Reject"
        loading={saving}
        onConfirm={handleReject}
        onCancel={() => setRejectTarget(null)}
      >
        <textarea
          rows={3}
          required
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Rejection reason..."
          className="input-field"
        />
      </ConfirmModal>
    </div>
  );
}
