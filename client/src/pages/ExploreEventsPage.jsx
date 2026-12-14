import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, SlidersHorizontal, X, Compass, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getApiErrorMessage } from '../services/api';
import EventCard from '../components/EventCard';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { EVENT_CATEGORIES, EVENT_SCOPES } from '../utils/constants';
import { useAuth } from '../context/AuthContext';

export default function ExploreEventsPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    search: '',
    department: '',
    category: '',
    eventScope: '',
    date: '',
    isFree: '',
    timeline: 'upcoming',
    sort: 'upcoming',
    page: 1,
  });

  useEffect(() => {
    api
      .get('/departments')
      .then(({ data }) => setDepartments(data.departments || []))
      .catch(() => {});
  }, []);

  const fetchEvents = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filters.search.trim()) params.set('search', filters.search.trim());
      if (filters.department) params.set('department', filters.department);
      if (filters.category) params.set('category', filters.category);
      if (filters.eventScope) params.set('eventScope', filters.eventScope);
      if (filters.date) params.set('date', filters.date);
      if (filters.isFree) params.set('isFree', filters.isFree);
      if (filters.timeline) params.set('timeline', filters.timeline);
      if (filters.sort) params.set('sort', filters.sort);
      params.set('page', String(filters.page));
      params.set('limit', '9');

      const { data } = await api.get(`/events?${params.toString()}`);
      setEvents(data.events || []);
      setPagination(data.pagination || { page: 1, pages: 1, total: 0 });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load events.'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const timer = setTimeout(fetchEvents, 200);
    return () => clearTimeout(timer);
  }, [fetchEvents]);

  const resetFilters = () => {
    setFilters({
      search: '',
      department: '',
      category: '',
      eventScope: '',
      date: '',
      isFree: '',
      timeline: 'upcoming',
      sort: 'upcoming',
      page: 1,
    });
  };

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }));
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Explore Campus Events
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Browse verified intra-department, inter-department, sports, and approved events.
          </p>
        </div>

        {user?.role === 'student' && (
          <Link to="/student/ai-finder" className="btn-primary text-xs">
            <Sparkles className="h-4 w-4" />
            Ask AI Event Finder
          </Link>
        )}
      </div>

      {/* Filter Toolbar */}
      <div className="card-surface mt-6 p-5">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
          Search & Filters
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
              placeholder="Search by title, keyword, venue, or topic..."
              className="input-field pl-10"
            />
          </div>

          <select
            value={filters.department}
            onChange={(e) => updateFilter('department', e.target.value)}
            className="input-field"
            aria-label="Filter by department"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d._id} value={d._id}>
                {d.code} — {d.name}
              </option>
            ))}
          </select>

          <select
            value={filters.category}
            onChange={(e) => updateFilter('category', e.target.value)}
            className="input-field"
            aria-label="Filter by category"
          >
            <option value="">All Categories</option>
            {EVENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={filters.eventScope}
            onChange={(e) => updateFilter('eventScope', e.target.value)}
            className="input-field"
            aria-label="Filter by scope"
          >
            <option value="">All Scopes</option>
            {EVENT_SCOPES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={filters.date}
            onChange={(e) => updateFilter('date', e.target.value)}
            className="input-field"
            aria-label="Filter by date"
          />

          <select
            value={filters.isFree}
            onChange={(e) => updateFilter('isFree', e.target.value)}
            className="input-field"
            aria-label="Filter by fee"
          >
            <option value="">Free & Paid</option>
            <option value="true">Free Events Only</option>
            <option value="false">Paid Events Only</option>
          </select>

          <select
            value={filters.timeline}
            onChange={(e) => updateFilter('timeline', e.target.value)}
            className="input-field"
            aria-label="Filter by timeline"
          >
            <option value="upcoming">Upcoming Events</option>
            <option value="completed">Completed / Past Events</option>
            <option value="">All Approved Events</option>
          </select>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>
              Showing <strong className="text-slate-800">{pagination.total}</strong> event(s)
            </span>
          </div>

          <div className="flex items-center gap-3">
            <select
              value={filters.sort}
              onChange={(e) => updateFilter('sort', e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
              aria-label="Sort events"
            >
              <option value="upcoming">Sort: Upcoming Date</option>
              <option value="popular">Sort: Most Popular</option>
              <option value="latest">Sort: Newly Added</option>
            </select>

            <button type="button" onClick={resetFilters} className="btn-secondary px-3 py-1.5 text-xs">
              <X className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Results Grid */}
      <div className="mt-8">
        {loading ? (
          <LoadingSpinner label="Discovering campus events..." />
        ) : events.length === 0 ? (
          <EmptyState
            icon={Compass}
            title="No matching events found"
            description="Try adjusting your search keywords, date, or department filters."
            action={
              <button type="button" onClick={resetFilters} className="btn-primary text-xs">
                Clear All Filters
              </button>
            }
          />
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((ev) => (
                <EventCard key={ev._id} event={ev} />
              ))}
            </div>

            {pagination.pages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setFilters((p) => ({ ...p, page: p.page - 1 }))}
                  className="btn-secondary px-3.5 py-1.5 text-xs"
                >
                  Previous
                </button>
                <span className="px-3 text-xs font-semibold text-slate-600">
                  Page {pagination.page} of {pagination.pages}
                </span>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.pages}
                  onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
                  className="btn-secondary px-3.5 py-1.5 text-xs"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
