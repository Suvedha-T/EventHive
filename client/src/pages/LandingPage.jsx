import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  CalendarCheck,
  ShieldCheck,
  Building2,
  ArrowRight,
  Compass,
  Users,
  BellRing,
} from 'lucide-react';
import api from '../services/api';
import EventCard from '../components/EventCard';
import { useAuth, getDashboardPathByRole } from '../context/AuthContext';

export default function LandingPage() {
  const { isAuthenticated, user } = useAuth();
  const [featuredEvents, setFeaturedEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(true);

  useEffect(() => {
    let active = true;
    const loadFeatured = async () => {
      try {
        const { data } = await api.get('/events?timeline=upcoming&limit=3');
        if (active) setFeaturedEvents(data.events || []);
      } catch {
        if (active) setFeaturedEvents([]);
      } finally {
        if (active) setLoadingEvents(false);
      }
    };
    loadFeatured();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-indigo-950 text-white">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-indigo-700/80 bg-indigo-900/70 px-3.5 py-1.5 text-xs font-semibold text-indigo-200">
                <Sparkles className="h-3.5 w-3.5 text-violet-300" />
                College-Wide Event Discovery & Management
              </span>
              <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
                Discover. Register. <span className="text-indigo-300">Participate.</span>
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-indigo-100/90 sm:text-lg">
                EventHive unifies every hackathon, technical symposium, workshop, sports
                tournament, and external opportunity across departments into one verified
                campus portal—powered by Gemini AI discovery.
              </p>

              <div className="mt-8 flex flex-wrap gap-3.5">
                <Link
                  to="/events"
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-950/40 transition hover:bg-indigo-400"
                >
                  <Compass className="h-4 w-4" />
                  Explore Events
                </Link>
                {isAuthenticated ? (
                  <Link
                    to={getDashboardPathByRole(user.role)}
                    className="inline-flex items-center gap-2 rounded-xl border border-indigo-700 bg-indigo-900/60 px-6 py-3 text-sm font-bold text-white transition hover:bg-indigo-800"
                  >
                    Go to Dashboard
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-2 rounded-xl border border-indigo-700 bg-indigo-900/60 px-6 py-3 text-sm font-bold text-white transition hover:bg-indigo-800"
                  >
                    Student Sign Up
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-indigo-800/80 bg-indigo-900/40 p-6 backdrop-blur-md">
                <div className="flex items-center gap-3 border-b border-indigo-800/80 pb-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/20 text-violet-300">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-white">Gemini AI Event Finder</h2>
                    <p className="text-xs text-indigo-200">
                      Grounded in live approved campus events
                    </p>
                  </div>
                </div>
                <div className="mt-4 space-y-3 text-xs">
                  <div className="rounded-xl bg-indigo-950/80 p-3.5 text-indigo-100">
                    “Show me upcoming AI and machine learning workshops for second-year students”
                  </div>
                  <div className="rounded-xl bg-indigo-950/80 p-3.5 text-indigo-100">
                    “Find free inter-department hackathons happening next week”
                  </div>
                  <div className="rounded-xl bg-indigo-950/80 p-3.5 text-indigo-100">
                    “Show approved events from departments other than mine”
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Role Workflows Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Built for Every Campus Role
          </h2>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Structured governance from submission and approval to seat-safe student registration.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          <div className="card-surface p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Users className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900">Students</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Browse verified department and external events, filter by eligibility and fee,
              register individually or as a team, and ask the Gemini AI Finder.
            </p>
          </div>

          <div className="card-surface p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <Building2 className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900">Department Organizers</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Publish events for your assigned department, track capacity and live participant
              rosters, send announcements, and revise feedback seamlessly.
            </p>
          </div>

          <div className="card-surface p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900">Campus Admins</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Manage departments and organizer assignments, review and approve event submissions,
              curate external events, and monitor college-wide analytics.
            </p>
          </div>
        </div>
      </section>

      {/* Featured Upcoming Events */}
      <section className="border-t border-slate-200/80 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
                Upcoming Approved Events
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Live listings synced directly from EventHive departments.
              </p>
            </div>
            <Link to="/events" className="btn-secondary text-xs">
              View All Events
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {loadingEvents ? (
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-80 animate-pulse rounded-2xl bg-slate-100" />
              ))}
            </div>
          ) : featuredEvents.length > 0 ? (
            <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {featuredEvents.map((event) => (
                <EventCard key={event._id} event={event} />
              ))}
            </div>
          ) : (
            <div className="mt-8 rounded-2xl border border-dashed border-slate-200 p-10 text-center">
              <CalendarCheck className="mx-auto h-8 w-8 text-indigo-500" />
              <p className="mt-3 text-sm font-semibold text-slate-800">
                No upcoming approved events published yet.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Organizers can submit events and admins can approve them from the dashboard.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-6 rounded-3xl bg-indigo-950 px-8 py-10 text-white sm:flex-row">
          <div>
            <div className="flex items-center gap-2 text-indigo-300">
              <BellRing className="h-4 w-4" />
              <span className="text-xs font-bold uppercase tracking-wider">Stay Updated</span>
            </div>
            <h3 className="mt-2 text-2xl font-extrabold">
              Ready to join your next campus event?
            </h3>
            <p className="mt-1 text-sm text-indigo-200">
              Create your student account to register in seconds and get real-time alerts.
            </p>
          </div>
          <Link
            to={isAuthenticated ? getDashboardPathByRole(user.role) : '/register'}
            className="shrink-0 rounded-xl bg-white px-6 py-3 text-sm font-bold text-indigo-950 transition hover:bg-indigo-50"
          >
            {isAuthenticated ? 'Open Dashboard' : 'Create Student Account'}
          </Link>
        </div>
      </section>
    </div>
  );
}
