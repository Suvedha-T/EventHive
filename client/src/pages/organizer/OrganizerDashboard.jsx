import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  CalendarDays,
  CheckCircle2,
  Hourglass,
  XCircle,
  Users,
  PlusCircle,
  ClipboardList,
  ArrowRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import api, { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import LoadingSpinner from '../../components/LoadingSpinner';
import { formatDate } from '../../utils/constants';

export default function OrganizerDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .get('/dashboard/organizer')
      .then(({ data: resData }) => {
        if (active) setData(resData);
      })
      .catch((err) => toast.error(getApiErrorMessage(err, 'Failed to load organizer dashboard.')))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingSpinner label="Loading organizer dashboard..." />;

  const stats = data?.stats || {};
  const eventStats = data?.eventWiseParticipants || [];
  const recentRegs = data?.recentRegistrations || [];
  const upcoming = data?.upcomingEvents || [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-indigo-950 p-6 text-white sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
            Organizer Workspace • {user?.department?.name || 'Department'}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold">Hello, {user?.name}</h1>
          <p className="mt-1 text-sm text-indigo-200">
            Create department events, monitor approval statuses, and manage participant rosters.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/organizer/events/new"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-indigo-400"
          >
            <PlusCircle className="h-4 w-4" />
            Create Event
          </Link>
          <Link
            to="/organizer/registrations"
            className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <ClipboardList className="h-4 w-4" />
            View Registrations
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Total Events"
          value={stats.totalCreatedEvents ?? 0}
          icon={CalendarDays}
          accent="indigo"
        />
        <StatCard
          title="Approved"
          value={stats.approvedEventsCount ?? 0}
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Pending"
          value={stats.pendingEventsCount ?? 0}
          icon={Hourglass}
          accent="amber"
        />
        <StatCard
          title="Rejected"
          value={stats.rejectedEventsCount ?? 0}
          icon={XCircle}
          accent="rose"
        />
        <StatCard
          title="Registrations"
          value={stats.totalRegistrations ?? 0}
          icon={Users}
          accent="violet"
        />
      </div>

      {/* Chart */}
      <div className="card-surface p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Event-Wise Participant Capacity</h2>
          <Link
            to="/organizer/events"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Manage Events
          </Link>
        </div>
        {eventStats.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            Create your first event to see registration analytics here.
          </p>
        ) : (
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={eventStats}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="shortTitle" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="registered" name="Registered" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                <Bar dataKey="capacity" name="Max Capacity" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Registrations */}
        <div className="card-surface p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Recent Registrations</h2>
            <Link
              to="/organizer/participants"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View Participants
            </Link>
          </div>
          {recentRegs.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">No registrations recorded yet.</p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {recentRegs.map((reg) => (
                <div key={reg._id} className="flex items-center justify-between py-3 text-xs">
                  <div>
                    <p className="font-bold text-slate-900">{reg.student?.name}</p>
                    <p className="text-slate-500">
                      {reg.event?.title} • {reg.student?.registrationNumber}
                    </p>
                  </div>
                  <StatusBadge status={reg.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Approved Events */}
        <div className="card-surface p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Upcoming Department Events</h2>
            <Link
              to="/organizer/events"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600"
            >
              All Events <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">No upcoming approved events.</p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {upcoming.map((ev) => (
                <div key={ev._id} className="flex items-center justify-between py-3 text-xs">
                  <div>
                    <Link
                      to={`/organizer/events/${ev._id}/registrations`}
                      className="font-bold text-slate-900 hover:text-indigo-600"
                    >
                      {ev.title}
                    </Link>
                    <p className="text-slate-500">
                      {formatDate(ev.eventDate)} • {ev.venue}
                    </p>
                  </div>
                  <span className="font-semibold text-indigo-700">
                    {ev.registeredCount} / {ev.maxCapacity}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
