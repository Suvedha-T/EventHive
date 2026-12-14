import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PlusCircle, Edit3, Trash2, Users, CalendarDays, CheckCircle, Ban } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';
import ConfirmModal from '../../components/ConfirmModal';
import { formatDate } from '../../utils/constants';

export default function ManageEventsPage() {
  const [events, setEvents] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const loadEvents = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ mine: 'true', limit: '50' });
      if (statusFilter) params.set('status', statusFilter);
      const { data } = await api.get(`/events?${params.toString()}`);
      setEvents(data.events || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to fetch department events.'));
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
      toast.success(`Event marked as ${status}.`);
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
      toast.error(getApiErrorMessage(err, 'Failed to delete event.'));
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Manage Department Events</h1>
          <p className="mt-1 text-sm text-slate-500">
            Edit events, track admin approval feedback, view registrations, or mark completed.
          </p>
        </div>
        <Link to="/organizer/events/new" className="btn-primary text-xs">
          <PlusCircle className="h-4 w-4" />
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
        <LoadingSpinner label="Loading your events..." />
      ) : events.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No events found"
          description="Create an event for your department to get started."
          action={
            <Link to="/organizer/events/new" className="btn-primary text-xs">
              Create Event
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {events.map((ev) => (
            <div key={ev._id} className="card-surface p-5">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={ev.status} />
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                      {ev.category}
                    </span>
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                      {ev.eventScope}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">{ev.title}</h3>
                  <p className="text-xs text-slate-500">
                    {formatDate(ev.eventDate)} • {ev.venue} •{' '}
                    <strong>
                      {ev.registeredCount} / {ev.maxCapacity}
                    </strong>{' '}
                    registered
                  </p>
                  {ev.status === 'Rejected' && ev.rejectionReason && (
                    <p className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700">
                      Rejection Reason: {ev.rejectionReason}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/organizer/events/${ev._id}/registrations`}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Users className="h-3.5 w-3.5" />
                    Registrations
                  </Link>
                  {!['Completed', 'Cancelled'].includes(ev.status) && (
                    <Link
                      to={`/organizer/events/${ev._id}/edit`}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      {ev.status === 'Rejected' ? 'Revise & Resubmit' : 'Edit'}
                    </Link>
                  )}
                  {ev.status === 'Approved' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(ev._id, 'Completed')}
                        className="btn-secondary px-3 py-1.5 text-xs text-emerald-700"
                      >
                        <CheckCircle className="h-3.5 w-3.5" />
                        Complete
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(ev._id, 'Cancelled')}
                        className="btn-secondary px-3 py-1.5 text-xs text-amber-700"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    </>
                  )}
                  {(ev.status === 'Pending' || ev.status === 'Rejected') && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(ev)}
                      className="btn-danger px-3 py-1.5 text-xs"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Event?"
        message={`Are you sure you want to permanently delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete Event"
        loading={actionLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
