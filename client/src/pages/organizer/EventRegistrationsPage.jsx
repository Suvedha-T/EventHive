import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ClipboardList, Download } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';
import { formatDate } from '../../utils/constants';

const ALLOWED_STATUSES = ['Registered', 'Approved', 'Attended', 'Waitlisted', 'Rejected'];

export default function EventRegistrationsPage() {
  const { id: routeEventId } = useParams();
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState(routeEventId || '');
  const [registrations, setRegistrations] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [loadingRegs, setLoadingRegs] = useState(false);

  useEffect(() => {
    api
      .get('/events?mine=true&limit=50')
      .then(({ data }) => {
        const list = data.events || [];
        setEvents(list);
        if (!routeEventId && list.length > 0) {
          setSelectedEventId(list[0]._id);
        }
      })
      .catch((err) => toast.error(getApiErrorMessage(err)))
      .finally(() => setLoadingEvents(false));
  }, [routeEventId]);

  const loadRegistrations = async (eventId) => {
    if (!eventId) return;
    try {
      setLoadingRegs(true);
      const { data } = await api.get(`/registrations/event/${eventId}`);
      setRegistrations(data.registrations || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to fetch registrations.'));
    } finally {
      setLoadingRegs(false);
    }
  };

  useEffect(() => {
    if (selectedEventId) {
      loadRegistrations(selectedEventId);
    }
  }, [selectedEventId]);

  const handleStatusUpdate = async (regId, newStatus) => {
    try {
      await api.patch(`/registrations/${regId}/status`, { status: newStatus });
      toast.success(`Updated status to ${newStatus}.`);
      setRegistrations((prev) =>
        prev.map((r) => (r._id === regId ? { ...r, status: newStatus } : r))
      );
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const exportCsv = () => {
    if (registrations.length === 0) return;
    const headers = ['Name', 'Email', 'RegNo', 'Department', 'Year', 'Type', 'TeamName', 'Status'];
    const rows = registrations.map((r) => [
      r.student?.name || '',
      r.student?.email || '',
      r.student?.registrationNumber || '',
      r.student?.department?.code || '',
      r.student?.year || '',
      r.registrationType,
      r.teamName || '',
      r.status,
    ]);
    const csvContent = [headers, ...rows]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `event-registrations-${selectedEventId}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loadingEvents) return <LoadingSpinner label="Loading events..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Event Registrations</h1>
          <p className="mt-1 text-sm text-slate-500">
            Inspect registrations, manage attendance/approvals, and export participant lists.
          </p>
        </div>

        {registrations.length > 0 && (
          <button type="button" onClick={exportCsv} className="btn-secondary text-xs">
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        )}
      </div>

      <div className="card-surface p-4">
        <label className="block text-xs font-semibold text-slate-700">Select Event</label>
        <select
          value={selectedEventId}
          onChange={(e) => setSelectedEventId(e.target.value)}
          className="input-field mt-1.5 max-w-xl"
        >
          {events.length === 0 ? (
            <option value="">No events available</option>
          ) : (
            events.map((ev) => (
              <option key={ev._id} value={ev._id}>
                {ev.title} ({ev.status}) — {ev.registeredCount}/{ev.maxCapacity}
              </option>
            ))
          )}
        </select>
      </div>

      {loadingRegs ? (
        <LoadingSpinner label="Loading registrations..." />
      ) : registrations.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No registrations yet"
          description="No students have registered for this event yet."
        />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Reg. No & Dept</th>
                <th className="px-4 py-3">Type / Team</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Update Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {registrations.map((reg) => (
                <tr key={reg._id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3.5">
                    <p className="font-bold text-slate-900">{reg.student?.name}</p>
                    <p className="text-slate-500">{reg.student?.email}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-slate-800">
                      {reg.student?.registrationNumber || '—'}
                    </p>
                    <p className="text-slate-500">
                      {reg.student?.department?.code || 'N/A'} • Year {reg.student?.year || '—'}
                    </p>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="capitalize font-medium text-slate-800">
                      {reg.registrationType}
                    </span>
                    {reg.teamName && (
                      <p className="text-indigo-600 font-semibold">
                        {reg.teamName} ({1 + (reg.teamMembers?.length || 0)})
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-slate-500">
                    {formatDate(reg.registrationDate)}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={reg.status} />
                  </td>
                  <td className="px-4 py-3.5">
                    <select
                      value={reg.status}
                      disabled={reg.status === 'Cancelled'}
                      onChange={(e) => handleStatusUpdate(reg._id, e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
                    >
                      {reg.status === 'Cancelled' ? (
                        <option value="Cancelled">Cancelled</option>
                      ) : (
                        ALLOWED_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))
                      )}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
