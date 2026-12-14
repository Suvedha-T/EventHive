import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CalendarDays, Eye, Trash2, CheckCircle, Ban } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';
import ConfirmModal from '../../components/ConfirmModal';
import { formatDate, formatFee } from '../../utils/constants';

export default function AllEventsPage() {
  const [events, setEvents] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const loadEvents = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ limit: '50' });
      if (statusFilter) params.set('status', statusFilter);
      const { data } = await api.get(`/events?${params.toString()}`);
      setEvents(data.events || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load events.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [statusFilter]);

  const handleStatusChange = async (eventId, status) => {
    try {
      await api.patch(`/events/${eventId}/status`, { status });
      toast.success(`Event status set to ${status}.`);
      await loadEvents();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      setActionLoading(true);
      await api.delete(`/events/${deleteTarget._id}`);
      toast.success('Event deleted.');
      setDeleteTarget(null);
      await loadEvents();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">All Campus Events</h1>
          <p className="mt-1 text-sm text-slate-500">
            Oversee every department event across all approval and lifecycle statuses.
          </p>
        </div>
        <Link to="/organizer/events/new" className="btn-primary text-xs">
          Create Event
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {['', 'Pending', 'Approved', 'Rejected', 'Completed', 'Cancelled'].map((st) => (
          <button
            key={st || 'all'}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              statusFilter === st
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {st || 'All'}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner label="Loading all events..." />
      ) : events.length === 0 ? (
        <EmptyState icon={CalendarDays} title="No events found" description="No events match the selected status." />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Dept & Organizer</th>
                <th className="px-4 py-3">Date & Fee</th>
                <th className="px-4 py-3">Seats</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.map((ev) => (
                <tr key={ev._id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3.5">
                    <p className="font-bold text-slate-900">{ev.title}</p>
                    <p className="text-slate-500">
                      {ev.category} • {ev.eventScope}
                    </p>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-slate-800">{ev.department?.code}</p>
                    <p className="text-slate-500">{ev.organizer?.name}</p>
                  </td>
                  <td className="px-4 py-3.5 text-slate-600">
                    <p>{formatDate(ev.eventDate)}</p>
                    <p>{formatFee(ev.registrationFee)}</p>
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-slate-800">
                    {ev.registeredCount} / {ev.maxCapacity}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={ev.status} />
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap gap-1.5">
                      <Link
                        to={`/events/${ev._id}`}
                        className="btn-secondary px-2.5 py-1 text-xs"
                        title="View event"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Link>
                      {ev.status === 'Approved' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(ev._id, 'Completed')}
                            className="btn-secondary px-2.5 py-1 text-xs text-emerald-700"
                            title="Mark Completed"
                          >
                            <CheckCircle className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(ev._id, 'Cancelled')}
                            className="btn-secondary px-2.5 py-1 text-xs text-amber-700"
                            title="Cancel Event"
                          >
                            <Ban className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(ev)}
                        className="btn-danger px-2.5 py-1 text-xs"
                        title="Delete Event"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Event?"
        message={`Delete "${deleteTarget?.title}"? Events with active registrations cannot be deleted and should be cancelled instead.`}
        confirmLabel="Delete"
        loading={actionLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
