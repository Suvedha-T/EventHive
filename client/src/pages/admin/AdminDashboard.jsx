import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Users,
  Shield,
  Building2,
  CalendarDays,
  Hourglass,
  CheckCircle2,
  XCircle,
  Ticket,
  Activity,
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
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import api, { getApiErrorMessage } from '../../services/api';
import StatCard from '../../components/StatCard';
import LoadingSpinner from '../../components/LoadingSpinner';

const PIE_COLORS = ['#4f46e5', '#7c3aed', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899'];

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .get('/dashboard/admin')
      .then(({ data: res }) => {
        if (active) setData(res);
      })
      .catch((err) => toast.error(getApiErrorMessage(err, 'Failed to load admin analytics.')))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingSpinner label="Loading platform analytics..." />;

  const stats = data?.stats || {};
  const deptStats = data?.departmentStats || [];
  const categoryStats = data?.categoryStats || [];
  const activity = data?.recentActivity || [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-indigo-950 p-6 text-white sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
            Campus Administration Console
          </p>
          <h1 className="mt-1 text-2xl font-extrabold">Platform Overview & Analytics</h1>
          <p className="mt-1 text-sm text-indigo-200">
            Monitor departments, organizer submissions, approvals, and live student participation.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/admin/approvals"
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400"
          >
            <Hourglass className="h-4 w-4" />
            Pending Approvals ({stats.pendingApprovals ?? 0})
          </Link>
          <Link
            to="/admin/departments"
            className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <Building2 className="h-4 w-4" />
            Manage Departments
          </Link>
        </div>
      </div>

      {/* Stat Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Students" value={stats.totalStudents ?? 0} icon={Users} accent="indigo" />
        <StatCard title="Total Organizers" value={stats.totalOrganizers ?? 0} icon={Shield} accent="violet" />
        <StatCard title="Departments" value={stats.totalDepartments ?? 0} icon={Building2} accent="sky" />
        <StatCard title="Total Events" value={stats.totalEvents ?? 0} icon={CalendarDays} accent="indigo" />
        <StatCard title="Pending Approvals" value={stats.pendingApprovals ?? 0} icon={Hourglass} accent="amber" />
        <StatCard title="Approved Events" value={stats.approvedEvents ?? 0} icon={CheckCircle2} accent="emerald" />
        <StatCard title="Rejected Events" value={stats.rejectedEvents ?? 0} icon={XCircle} accent="rose" />
        <StatCard title="Total Registrations" value={stats.totalRegistrations ?? 0} icon={Ticket} accent="violet" />
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card-surface p-6 lg:col-span-2">
          <h2 className="text-base font-bold text-slate-900">
            Department-Wise Events & Registrations
          </h2>
          {deptStats.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">
              No department event data yet.
            </p>
          ) : (
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptStats}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="departmentCode" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="totalEvents" name="Events" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                  <Bar
                    dataKey="totalRegistrations"
                    name="Registrations"
                    fill="#7c3aed"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card-surface p-6">
          <h2 className="text-base font-bold text-slate-900">Events by Category</h2>
          {categoryStats.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">No events categorized yet.</p>
          ) : (
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryStats}
                    dataKey="count"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    outerRadius={85}
                    label
                  >
                    {categoryStats.map((entry, idx) => (
                      <Cell key={entry.category} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Recent Platform Activity */}
      <div className="card-surface p-6">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base font-bold text-slate-900">Recent Platform Activity</h2>
        </div>
        {activity.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">No recent activity logged.</p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {activity.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-800">{item.title}</p>
                  <p className="text-slate-500">Actor: {item.actor}</p>
                </div>
                <span className="text-slate-400">
                  {new Date(item.timestamp).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
