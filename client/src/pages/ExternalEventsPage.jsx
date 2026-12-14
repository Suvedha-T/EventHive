import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Globe,
  MapPin,
  Calendar,
  Clock,
  ExternalLink,
  BookmarkCheck,
  Bookmark,
  Search,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { formatDate } from '../utils/constants';

export default function ExternalEventsPage() {
  const { user, isAuthenticated } = useAuth();
  const [events, setEvents] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState(null);

  const loadExternalEvents = async (q = search) => {
    try {
      setLoading(true);
      const params = q.trim() ? `?search=${encodeURIComponent(q.trim())}` : '';
      const { data } = await api.get(`/external-events${params}`);
      setEvents(data.externalEvents || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to fetch external events.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => loadExternalEvents(search), 200);
    return () => clearTimeout(t);
  }, [search]);

  const handleToggleInterest = async (eventId) => {
    if (!isAuthenticated || user?.role !== 'student') {
      toast.error('Please sign in as a student to mark interest.');
      return;
    }
    try {
      setTogglingId(eventId);
      const { data } = await api.post(`/external-events/${eventId}/interest`);
      toast.success(data.message);
      await loadExternalEvents(search);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Approved External Events
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Admin-verified hackathons, conferences, and competitions hosted by external institutions.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search external events..."
            className="input-field pl-10"
          />
        </div>
      </div>

      <div className="mt-8">
        {loading ? (
          <LoadingSpinner label="Loading external events..." />
        ) : events.length === 0 ? (
          <EmptyState
            icon={Globe}
            title="No approved external events found"
            description="Check back soon for inter-university competitions and external symposiums."
          />
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {events.map((item) => {
              const isInterested =
                user &&
                item.interestedStudents?.some(
                  (entry) => String(entry.student) === String(user._id)
                );

              return (
                <article key={item._id} className="card-surface flex flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                        {item.category}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {item.interestedStudents?.length || 0} interested
                      </span>
                    </div>

                    <h2 className="mt-3 text-lg font-bold text-slate-900">{item.eventName}</h2>
                    <p className="text-xs font-semibold text-indigo-600">{item.organizationName}</p>
                    <p className="mt-3 line-clamp-3 text-sm text-slate-600">{item.description}</p>

                    <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-indigo-500" />
                        <span>Event Date: {formatDate(item.eventDate)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-indigo-500" />
                        <span>{item.location}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-amber-500" />
                        <span>Deadline: {formatDate(item.registrationDeadline)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-col gap-2 border-t border-slate-100 pt-4">
                    <a
                      href={item.externalRegistrationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary w-full text-xs"
                    >
                      Visit Official Registration Link
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    {item.registrationMode !== 'external_only' && user?.role === 'student' && (
                      <button
                        type="button"
                        disabled={togglingId === item._id}
                        onClick={() => handleToggleInterest(item._id)}
                        className={`w-full text-xs ${
                          isInterested ? 'btn-secondary border-indigo-300 text-indigo-700' : 'btn-secondary'
                        }`}
                      >
                        {isInterested ? (
                          <>
                            <BookmarkCheck className="h-3.5 w-3.5 text-indigo-600" />
                            Interested on EventHive
                          </>
                        ) : (
                          <>
                            <Bookmark className="h-3.5 w-3.5" />
                            Mark Interest on EventHive
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
