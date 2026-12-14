const STATUS_STYLES = {
  Approved: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Registered: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  Pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  Rejected: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  Cancelled: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  Completed: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  Attended: 'bg-teal-50 text-teal-700 ring-teal-600/20',
  Waitlisted: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  Active: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Inactive: 'bg-slate-100 text-slate-600 ring-slate-500/20',
};

export default function StatusBadge({ status }) {
  const classes =
    STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 ring-slate-500/20';

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${classes}`}
    >
      {status}
    </span>
  );
}
