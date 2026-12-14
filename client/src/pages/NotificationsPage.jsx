import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Bell, Check, CheckCheck, ExternalLink } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filterUnread, setFilterUnread] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async (unreadOnly = filterUnread) => {
    try {
      setLoading(true);
      const { data } = await api.get(`/notifications?unreadOnly=${unreadOnly}`);
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to fetch notifications.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications(filterUnread);
  }, [filterUnread]);

  const handleMarkRead = async (id) => {
    try {
      const { data } = await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount(data.unreadCount ?? 0);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      toast.success('All notifications marked as read.');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Notifications</h1>
          <p className="mt-1 text-sm text-slate-500">
            Stay updated on registrations, approvals, and announcements ({unreadCount} unread).
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setFilterUnread((p) => !p)}
            className={filterUnread ? 'btn-primary text-xs' : 'btn-secondary text-xs'}
          >
            {filterUnread ? 'Showing Unread' : 'Unread Only'}
          </button>
          {unreadCount > 0 && (
            <button type="button" onClick={handleMarkAllRead} className="btn-secondary text-xs">
              <CheckCheck className="h-4 w-4" />
              Mark All Read
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading notifications..." />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="You're all caught up"
          description={
            filterUnread
              ? 'No unread notifications right now.'
              : 'Notifications about events and registrations will appear here.'
          }
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((item) => (
            <div
              key={item._id}
              className={`card-surface flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center ${
                !item.isRead ? 'border-l-4 border-l-indigo-600 bg-indigo-50/30' : ''
              }`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-600">
                    {item.type.replace(/_/g, ' ')}
                  </span>
                  {!item.isRead && (
                    <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      New
                    </span>
                  )}
                  <span className="text-xs text-slate-400">
                    {new Date(item.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="text-sm font-medium text-slate-800">{item.message}</p>
                {item.relatedEvent?._id && (
                  <Link
                    to={`/events/${item.relatedEvent._id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    View Event: {item.relatedEvent.title}
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                )}
              </div>

              {!item.isRead && (
                <button
                  type="button"
                  onClick={() => handleMarkRead(item._id)}
                  className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
                >
                  <Check className="h-3.5 w-3.5" />
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
