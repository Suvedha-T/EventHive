import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Megaphone, Send } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';

export default function AnnouncementsPage() {
  const [events, setEvents] = useState([]);
  const [eventId, setEventId] = useState('');
  const [type, setType] = useState('announcement');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    api
      .get('/events?mine=true&status=Approved&limit=50')
      .then(({ data }) => {
        const list = data.events || [];
        setEvents(list);
        if (list.length > 0) setEventId(list[0]._id);
      })
      .catch((err) => toast.error(getApiErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!eventId || !message.trim()) return;
    try {
      setSending(true);
      const { data } = await api.post(`/events/${eventId}/announce`, {
        message: message.trim(),
        type,
      });
      toast.success(data.message || 'Announcement sent!');
      setMessage('');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to send announcement.'));
    } finally {
      setSending(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading approved events..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
          <Megaphone className="h-6 w-6 text-indigo-600" />
          Participant Announcements
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Send real-time in-app reminders and updates to students registered for your events.
        </p>
      </div>

      <form onSubmit={handleSend} className="card-surface max-w-2xl space-y-5 p-6">
        <div>
          <label className="block text-xs font-semibold text-slate-700">Target Event *</label>
          <select
            required
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
            className="input-field mt-1.5"
          >
            {events.length === 0 ? (
              <option value="">No approved events available</option>
            ) : (
              events.map((ev) => (
                <option key={ev._id} value={ev._id}>
                  {ev.title} ({ev.registeredCount} registered)
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Notification Type</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="input-field mt-1.5"
          >
            <option value="announcement">Announcement</option>
            <option value="reminder">Event Reminder</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Message *</label>
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="e.g., Venue shifted to Auditorium B. Please arrive 15 minutes early with your ID card."
            className="input-field mt-1.5"
          />
        </div>

        <button
          type="submit"
          disabled={sending || events.length === 0}
          className="btn-primary"
        >
          <Send className="h-4 w-4" />
          {sending ? 'Broadcasting...' : 'Send to Registered Students'}
        </button>
      </form>
    </div>
  );
}
