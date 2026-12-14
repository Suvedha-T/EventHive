import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Ticket,
  CalendarClock,
  Hourglass,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  Bell,
  Compass,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api, { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import StatCard from '../../components/StatCard';
import EventCard from '../../components/EventCard';
import StatusBadge from '../../components/StatusBadge';
import LoadingSpinner from '../../components/LoadingSpinner';
import { formatDate } from '../../utils/constants';

export default function StudentDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadDashboard = async () => {
      try {
        const res = await api.get('/dashboard/student');
        if (active) setData(res.data);
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Failed to load student dashboard.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingSpinner label="Loading your dashboard..." />;

  const stats = data?.stats || {};
  const upcomingRegistered = data?.upcomingRegistered || [];
  const recommendedEvents = data?.recommendedEvents || [];
  const upcomingEvents = data?.upcomingEvents || [];
  const recentNotifications = data?.recentNotifications || [];
  const chartData = data?.participationByCategory || [];

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-indigo-950 p-6 text-white sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
            Student Portal • {user?.department?.code || 'Campus'} • Year {user?.year || '—'}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold">Welcome back, {user?.name}</h1>
          <p className="mt-1 text-sm text-indigo-200">
            Track your registrations, discover upcoming department events, or ask our AI assistant.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/student/ai-finder"
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-violet-500"
          >
            <Sparkles className="h-4 w-4" />
            AI Event Finder
          </Link>
          <Link
            to="/events"
            className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <Compass className="h-4 w-4" />
            Explore Events
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Registered"
          value={stats.totalRegistered ?? 0}
          subtitle="Active event registrations"
          icon={Ticket}
          accent="indigo"
        />
        <StatCard
          title="Upcoming Events"
          value={stats.upcomingRegisteredCount ?? 0}
          subtitle="Scheduled ahead"
          icon={CalendarClock}
          accent="violet"
        />
        <StatCard
          title="Pending / Waitlisted"
          value={stats.pendingRegistrationsCount ?? 0}
          subtitle="Awaiting confirmation"
          icon={Hourglass}
          accent="amber"
        />
        <StatCard
          title="Completed / Attended"
          value={stats.completedOrAttendedCount ?? 0}
          subtitle="Past participation"
          icon={CheckCircle2}
          accent="emerald"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Upcoming Registered Events */}
        <div className="card-surface p-6 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Your Upcoming Registrations</h2>
            <Link
              to="/student/registrations"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View All
            </Link>
          </div>

          {upcomingRegistered.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 p-8 text-center">
              <p className="text-sm font-medium text-slate-600">
                You have no upcoming registered events yet.
              </p>
              <Link to="/events" className="btn-primary mt-3 text-xs">
                Browse Events
              </Link>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {upcomingRegistered.map((reg) => (
                <div
                  key={reg._id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div>
                    <Link
                      to={`/events/${reg.event?._id}`}
                      className="text-sm font-bold text-slate-900 hover:text-indigo-600"
                    >
                      {reg.event?.title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {formatDate(reg.event?.eventDate)} • {reg.event?.venue} •{' '}
                      <span className="capitalize">{reg.registrationType}</span>
                    </p>
                  </div>
                  <StatusBadge status={reg.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Notifications */}
        <div className="card-surface p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Bell className="h-4 w-4 text-indigo-600" />
              Recent Notifications
            </h2>
            <Link
              to="/notifications"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View All
            </Link>
          </div>

          {recentNotifications.length === 0 ? (
            <p className="mt-6 text-center text-xs text-slate-500">No recent notifications.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {recentNotifications.map((n) => (
                <div
                  key={n._id}
                  className={`rounded-xl border p-3 text-xs ${
                    n.isRead
                      ? 'border-slate-100 bg-slate-50/60 text-slate-600'
                      : 'border-indigo-100 bg-indigo-50/60 font-medium text-slate-800'
                  }`}
                >
                  <p>{n.message}</p>
                  <span className="mt-1 block text-[10px] text-slate-400">
                    {new Date(n.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Category Participation Chart */}
      {chartData.length > 0 && (
        <div className="card-surface p-6">
          <h2 className="text-base font-bold text-slate-900">Your Registrations by Category</h2>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" name="Registrations" fill="#4f46e5" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Recommended Events */}
      <div>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-900">Recommended For You</h2>
          <Link
            to="/events"
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            See All Events <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {recommendedEvents.length === 0 && upcomingEvents.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No upcoming events available right now.</p>
        ) : (
          <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {(recommendedEvents.length > 0 ? recommendedEvents : upcomingEvents)
              .slice(0, 3)
              .map((ev) => (
                <EventCard key={ev._id} event={ev} />
              ))}
          </div>
        )}
      </div>
    </div>
  );
}
