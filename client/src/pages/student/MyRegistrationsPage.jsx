import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Ticket, Eye, Edit3, XCircle, Calendar, MapPin, Users } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';
import ConfirmModal from '../../components/ConfirmModal';
import { formatDate } from '../../utils/constants';

export default function MyRegistrationsPage() {
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedReg, setSelectedReg] = useState(null);
  const [editingReg, setEditingReg] = useState(null);
  const [editForm, setEditForm] = useState({ teamName: '', notes: '', teamMembers: [] });
  const [cancelTarget, setCancelTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const loadRegistrations = async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/registrations/my');
      setRegistrations(data.registrations || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to fetch registrations.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRegistrations();
  }, []);

  const openEditModal = (reg) => {
    setEditingReg(reg);
    setEditForm({
      teamName: reg.teamName || '',
      notes: reg.notes || '',
      teamMembers: (reg.teamMembers || []).map((m) => ({ ...m })),
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingReg) return;
    try {
      setActionLoading(true);
      await api.put(`/registrations/${editingReg._id}`, editForm);
      toast.success('Registration updated.');
      setEditingReg(null);
      await loadRegistrations();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update registration.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    try {
      setActionLoading(true);
      await api.patch(`/registrations/${cancelTarget._id}/cancel`);
      toast.success('Registration cancelled.');
      setCancelTarget(null);
      await loadRegistrations();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to cancel registration.'));
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading your registrations..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">My Registrations</h1>
          <p className="mt-1 text-sm text-slate-500">
            View details, update team members, or cancel registrations before event deadlines.
          </p>
        </div>
        <Link to="/events" className="btn-primary text-xs">
          Discover More Events
        </Link>
      </div>

      {registrations.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title="No registrations yet"
          description="Explore upcoming workshops, hackathons, and competitions to register."
          action={
            <Link to="/events" className="btn-primary text-xs">
              Explore Events
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4">
          {registrations.map((reg) => {
            const ev = reg.event;
            const deadlinePassed =
              ev?.registrationDeadline && new Date(ev.registrationDeadline) < new Date();
            const canModify =
              !deadlinePassed &&
              !['Cancelled', 'Rejected', 'Attended'].includes(reg.status);

            return (
              <div
                key={reg._id}
                className="card-surface flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={reg.status} />
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold capitalize text-slate-600">
                      {reg.registrationType}
                    </span>
                    {reg.teamName && (
                      <span className="text-xs font-semibold text-indigo-600">
                        Team: {reg.teamName}
                      </span>
                    )}
                  </div>

                  <Link
                    to={`/events/${ev?._id}`}
                    className="block text-lg font-bold text-slate-900 hover:text-indigo-600"
                  >
                    {ev?.title || 'Event Removed'}
                  </Link>

                  <div className="flex flex-wrap gap-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                      {formatDate(ev?.eventDate)}
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                      {ev?.venue}
                    </span>
                    <span>Registered on {formatDate(reg.registrationDate)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedReg(reg)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Details
                  </button>
                  {canModify && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditModal(reg)}
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Update
                      </button>
                      <button
                        type="button"
                        onClick={() => setCancelTarget(reg)}
                        className="btn-danger px-3 py-1.5 text-xs"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Details Modal */}
      {selectedReg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">Registration Details</h3>
              <StatusBadge status={selectedReg.status} />
            </div>
            <p className="mt-1 text-sm font-semibold text-indigo-700">
              {selectedReg.event?.title}
            </p>
            <dl className="mt-4 space-y-2.5 text-xs text-slate-600">
              <div>
                <dt className="font-semibold text-slate-800">Registration ID</dt>
                <dd className="font-mono">{selectedReg._id}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-800">Type</dt>
                <dd className="capitalize">{selectedReg.registrationType}</dd>
              </div>
              {selectedReg.teamName && (
                <div>
                  <dt className="font-semibold text-slate-800">Team Name</dt>
                  <dd>{selectedReg.teamName}</dd>
                </div>
              )}
              {selectedReg.teamMembers?.length > 0 && (
                <div>
                  <dt className="flex items-center gap-1 font-semibold text-slate-800">
                    <Users className="h-3.5 w-3.5" /> Team Members
                  </dt>
                  <ul className="mt-1 list-disc pl-5">
                    {selectedReg.teamMembers.map((m, idx) => (
                      <li key={idx}>
                        {m.name} {m.registrationNumber ? `(${m.registrationNumber})` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {selectedReg.notes && (
                <div>
                  <dt className="font-semibold text-slate-800">Notes</dt>
                  <dd>{selectedReg.notes}</dd>
                </div>
              )}
            </dl>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedReg(null)}
                className="btn-secondary"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingReg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-extrabold text-slate-900">Update Registration</h3>
            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
              {editingReg.registrationType === 'team' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Team Name</label>
                    <input
                      type="text"
                      required
                      value={editForm.teamName}
                      onChange={(e) => setEditForm((p) => ({ ...p, teamName: e.target.value }))}
                      className="input-field mt-1"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      Team Members
                    </label>
                    {editForm.teamMembers.map((m, idx) => (
                      <div key={idx} className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          placeholder="Name"
                          value={m.name}
                          onChange={(e) =>
                            setEditForm((p) => ({
                              ...p,
                              teamMembers: p.teamMembers.map((tm, i) =>
                                i === idx ? { ...tm, name: e.target.value } : tm
                              ),
                            }))
                          }
                          className="input-field py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          placeholder="Reg. No."
                          value={m.registrationNumber || ''}
                          onChange={(e) =>
                            setEditForm((p) => ({
                              ...p,
                              teamMembers: p.teamMembers.map((tm, i) =>
                                i === idx
                                  ? { ...tm, registrationNumber: e.target.value }
                                  : tm
                              ),
                            }))
                          }
                          className="input-field py-1.5 text-xs uppercase"
                        />
                      </div>
                    ))}
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">Notes</label>
                <textarea
                  rows={2}
                  value={editForm.notes}
                  onChange={(e) => setEditForm((p) => ({ ...p, notes: e.target.value }))}
                  className="input-field mt-1"
                />
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingReg(null)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={actionLoading} className="btn-primary">
                  {actionLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title="Cancel Registration?"
        message={`Are you sure you want to cancel your registration for "${cancelTarget?.event?.title}"? Your seat will be released.`}
        confirmLabel="Yes, Cancel Registration"
        loading={actionLoading}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
