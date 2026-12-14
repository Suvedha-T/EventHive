import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Users, Search } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';

export default function ParticipantsPage() {
  const [events, setEvents] = useState([]);
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [eventFilter, setEventFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadAllParticipants = async () => {
      try {
        setLoading(true);
        const { data } = await api.get('/events?mine=true&limit=50');
        const myEvents = data.events || [];
        setEvents(myEvents);

        const regResponses = await Promise.all(
          myEvents.map((ev) =>
            api
              .get(`/registrations/event/${ev._id}?limit=100`)
              .then((res) =>
                (res.data.registrations || [])
                  .filter((r) => r.status !== 'Cancelled')
                  .map((r) => ({ ...r, eventTitle: ev.title, eventId: ev._id }))
              )
              .catch(() => [])
          )
        );
        setRows(regResponses.flat());
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Failed to load participants.'));
      } finally {
        setLoading(false);
      }
    };
    loadAllParticipants();
  }, []);

  const filteredRows = rows.filter((row) => {
    if (eventFilter && row.eventId !== eventFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        row.student?.name?.toLowerCase().includes(q) ||
        row.student?.email?.toLowerCase().includes(q) ||
        row.student?.registrationNumber?.toLowerCase().includes(q) ||
        row.teamName?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  if (loading) return <LoadingSpinner label="Loading participant directory..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Participants Directory</h1>
        <p className="mt-1 text-sm text-slate-500">
          Search active participants across all events hosted by your department.
        </p>
      </div>

      <div className="card-surface flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student name, reg no, email, or team..."
            className="input-field pl-10"
          />
        </div>
        <select
          value={eventFilter}
          onChange={(e) => setEventFilter(e.target.value)}
          className="input-field sm:w-72"
        >
          <option value="">All My Events</option>
          {events.map((ev) => (
            <option key={ev._id} value={ev._id}>
              {ev.title}
            </option>
          ))}
        </select>
      </div>

      {filteredRows.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No participants found"
          description="Try adjusting your search or event filter."
        />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Participant</th>
                <th className="px-4 py-3">Reg. Number</th>
                <th className="px-4 py-3">Dept & Year</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Team</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map((row) => (
                <tr key={row._id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3.5">
                    <p className="font-bold text-slate-900">{row.student?.name}</p>
                    <p className="text-slate-500">{row.student?.email}</p>
                  </td>
                  <td className="px-4 py-3.5 font-mono font-semibold text-slate-800">
                    {row.student?.registrationNumber || '—'}
                  </td>
                  <td className="px-4 py-3.5 text-slate-600">
                    {row.student?.department?.code || 'N/A'} • Year {row.student?.year || '—'}
                  </td>
                  <td className="px-4 py-3.5 font-medium text-slate-800">{row.eventTitle}</td>
                  <td className="px-4 py-3.5 text-slate-600">
                    {row.teamName ? `${row.teamName}` : 'Individual'}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={row.status} />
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
