import { Link } from 'react-router-dom';
import { Calendar, Clock, MapPin, Users, ArrowRight } from 'lucide-react';
import { FALLBACK_POSTERS, formatDate, formatFee } from '../utils/constants';

export default function EventCard({ event }) {
  const availableSeats =
    event.availableSeats !== undefined
      ? event.availableSeats
      : Math.max(0, (event.maxCapacity || 0) - (event.registeredCount || 0));

  const poster =
    event.posterUrl && event.posterUrl.trim()
      ? event.posterUrl
      : FALLBACK_POSTERS[event.category] || FALLBACK_POSTERS.Other;

  const isDeadlinePassed =
    event.registrationDeadline && new Date(event.registrationDeadline) < new Date();
  const isFull = availableSeats <= 0;

  return (
    <article className="card-surface group flex flex-col overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative h-44 w-full overflow-hidden bg-slate-100">
        <img
          src={poster}
          alt={event.title}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/15 to-transparent" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-indigo-600/95 px-2.5 py-0.5 text-xs font-semibold text-white shadow-sm">
            {event.category}
          </span>
          <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-semibold text-slate-800 shadow-sm">
            {event.department?.code || 'College'}
          </span>
        </div>
        <div className="absolute right-3 top-3">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold shadow-sm ${
              Number(event.registrationFee) === 0
                ? 'bg-emerald-500 text-white'
                : 'bg-slate-900/90 text-white'
            }`}
          >
            {formatFee(event.registrationFee)}
          </span>
        </div>
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs font-medium text-white/95">
          <span className="rounded-md bg-slate-900/60 px-2 py-0.5 backdrop-blur-sm">
            {event.eventScope}
          </span>
          {isFull ? (
            <span className="rounded-md bg-rose-600/90 px-2 py-0.5 font-semibold">Full</span>
          ) : isDeadlinePassed ? (
            <span className="rounded-md bg-amber-600/90 px-2 py-0.5 font-semibold">Closed</span>
          ) : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="line-clamp-2 text-lg font-bold leading-snug text-slate-900 group-hover:text-indigo-700">
          {event.title}
        </h3>

        <div className="mt-3 space-y-2 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-indigo-500" />
            <span className="font-medium text-slate-700">{formatDate(event.eventDate)}</span>
            {event.startTime && <span className="text-slate-400">• {event.startTime}</span>}
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-indigo-500" />
            <span className="truncate">{event.venue}</span>
          </div>
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="flex items-center gap-1.5">
              <Users className="h-4 w-4 shrink-0 text-indigo-500" />
              <span>
                <strong className="text-slate-800">{availableSeats}</strong> / {event.maxCapacity} seats left
              </span>
            </span>
          </div>
          <div className="flex items-center gap-2 text-slate-500">
            <Clock className="h-4 w-4 shrink-0 text-amber-500" />
            <span>Register by {formatDate(event.registrationDeadline)}</span>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100">
          <Link
            to={`/events/${event._id}`}
            className="btn-primary w-full justify-between px-4 py-2 text-xs"
          >
            <span>View Details</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}
