import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { CheckSquare, Check, X, Calendar, MapPin, Users, Eye } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';
import ConfirmModal from '../../components/ConfirmModal';
import { formatDate, formatFee } from '../../utils/constants';

export default function EventApprovalPage() {
  const [activeTab, setActiveTab] = useState('Pending');
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState(null);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processing, setProcessing] = useState(false);

  const loadEvents = async (status = activeTab) => {
    try {
      setLoading(true);
      const { data } = await api.get(`/events?status=${status}&limit=50`);
      setEvents(data.events || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to fetch events for review.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents(activeTab);
  }, [activeTab]);

  const handleApprove = async (eventId) => {
    try {
      setProcessing(true);
      await api.patch(`/events/${eventId}/approve`);
      toast.success('Event approved and published to students!');
      setSelectedEvent(null);
      await loadEvents(activeTab);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Approval failed.'));
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!rejectTarget || !rejectionReason.trim()) {
      toast.error('Please enter a rejection reason.');
      return;
    }
    try {
      setProcessing(true);
      await api.patch(`/events/${rejectTarget._id}/reject`, {
        reason: rejectionReason.trim(),
      });
      toast.success('Event rejected and organizer notified.');
      setRejectTarget(null);
      setRejectionReason('');
      setSelectedEvent(null);
      await loadEvents(activeTab);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Rejection failed.'));
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Event Approval Queue</h1>
        <p className="mt-1 text-sm text-slate-500">
          Review organizer submissions, verify details, and approve or reject with feedback.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-3">
        {['Pending', 'Approved', 'Rejected'].map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === tab
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab} Events
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner label={`Loading ${activeTab.toLowerCase()} events...`} />
      ) : events.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title={`No ${activeTab.toLowerCase()} events`}
          description={`There are currently no events in the ${activeTab} queue.`}
        />
      ) : (
        <div className="space-y-4">
          {events.map((ev) => (
            <div key={ev._id} className="card-surface p-5">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={ev.status} />
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                      {ev.department?.code}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                      {ev.category} • {ev.eventScope}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900">{ev.title}</h3>
                  <p className="line-clamp-2 text-xs text-slate-600">{ev.description}</p>

                  <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                      {formatDate(ev.eventDate)} ({ev.startTime})
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                      {ev.venue}
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-indigo-500" />
                      Cap: {ev.maxCapacity} • {formatFee(ev.registrationFee)}
                    </span>
                    <span>By: {ev.organizer?.name}</span>
                  </div>

                  {ev.status === 'Rejected' && ev.rejectionReason && (
                    <p className="mt-2 rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700">
                      Rejection Reason: {ev.rejectionReason}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedEvent(ev)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Inspect
                  </button>
                  {ev.status !== 'Approved' && (
                    <button
                      type="button"
                      disabled={processing}
                      onClick={() => handleApprove(ev._id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </button>
                  )}
                  {ev.status !== 'Rejected' && (
                    <button
                      type="button"
                      disabled={processing}
                      onClick={() => {
                        setRejectTarget(ev);
                        setRejectionReason('');
                      }}
                      className="btn-danger px-3.5 py-2 text-xs"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Event Details Inspection Modal */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <StatusBadge status={selectedEvent.status} />
                <h3 className="mt-2 text-xl font-extrabold text-slate-900">
                  {selectedEvent.title}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedEvent.department?.name} • Organizer: {selectedEvent.organizer?.name} (
                  {selectedEvent.organizer?.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm text-slate-700">
              <p className="whitespace-pre-line">{selectedEvent.description}</p>
              <div className="grid gap-3 rounded-xl bg-slate-50 p-4 text-xs sm:grid-cols-2">
                <div>
                  <strong>Category:</strong> {selectedEvent.category}
                </div>
                <div>
                  <strong>Scope:</strong> {selectedEvent.eventScope}
                </div>
                <div>
                  <strong>Event Date:</strong> {formatDate(selectedEvent.eventDate)} (
                  {selectedEvent.startTime} – {selectedEvent.endTime})
                </div>
                <div>
                  <strong>Reg. Deadline:</strong> {formatDate(selectedEvent.registrationDeadline)}
                </div>
                <div>
                  <strong>Venue:</strong> {selectedEvent.venue}
                </div>
                <div>
                  <strong>Capacity / Fee:</strong> {selectedEvent.maxCapacity} seats /{' '}
                  {formatFee(selectedEvent.registrationFee)}
                </div>
                <div className="sm:col-span-2">
                  <strong>Eligibility:</strong> {selectedEvent.eligibilityCriteria}
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="btn-secondary"
              >
                Close
              </button>
              {selectedEvent.status !== 'Rejected' && (
                <button
                  type="button"
                  onClick={() => {
                    setRejectTarget(selectedEvent);
                    setRejectionReason('');
                  }}
                  className="btn-danger"
                >
                  Reject
                </button>
              )}
              {selectedEvent.status !== 'Approved' && (
                <button
                  type="button"
                  onClick={() => handleApprove(selectedEvent._id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  Approve Event
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      <ConfirmModal
        open={Boolean(rejectTarget)}
        title="Reject Event Submission"
        message={`Provide a clear rejection reason for "${rejectTarget?.title}" so the organizer can revise and resubmit.`}
        confirmLabel="Confirm Rejection"
        loading={processing}
        onConfirm={handleReject}
        onCancel={() => setRejectTarget(null)}
      >
        <textarea
          rows={3}
          required
          value={rejectionReason}
          onChange={(e) => setRejectionReason(e.target.value)}
          placeholder="e.g., Please specify exact lab room number and update registration deadline."
          className="input-field"
        />
      </ConfirmModal>
    </div>
  );
}
