import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  Users,
  Building2,
  User,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import { FALLBACK_POSTERS, formatDate, formatFee } from '../utils/constants';

export default function EventDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const [event, setEvent] = useState(null);
  const [myRegistration, setMyRegistration] = useState(null);
  const [eligibility, setEligibility] = useState({ eligible: true, reason: '' });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Registration modal state
  const [showRegModal, setShowRegModal] = useState(false);
  const [regType, setRegType] = useState('individual');
  const [teamName, setTeamName] = useState('');
  const [teamMembers, setTeamMembers] = useState([
    { name: '', registrationNumber: '', email: '', department: '', year: '' },
  ]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadEvent = async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const { data } = await api.get(`/events/${id}`);
      setEvent(data.event);
      setMyRegistration(data.myRegistration || null);
      setEligibility(data.eligibility || { eligible: true, reason: '' });
      if (data.event?.registrationType === 'team') {
        setRegType('team');
      } else {
        setRegType('individual');
      }
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Unable to load event details.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvent();
  }, [id]);

  const addTeamMember = () => {
    if (event && 1 + teamMembers.length >= event.maxTeamSize) {
      toast.error(`Maximum team size is ${event.maxTeamSize}.`);
      return;
    }
    setTeamMembers((prev) => [
      ...prev,
      { name: '', registrationNumber: '', email: '', department: '', year: '' },
    ]);
  };

  const removeTeamMember = (index) => {
    setTeamMembers((prev) => prev.filter((_, idx) => idx !== index));
  };

  const updateMemberField = (index, field, value) => {
    setTeamMembers((prev) =>
      prev.map((m, idx) => (idx === index ? { ...m, [field]: value } : m))
    );
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const payload = {
        eventId: event._id,
        registrationType: regType,
        notes,
      };
      if (regType === 'team') {
        payload.teamName = teamName.trim();
        payload.teamMembers = teamMembers
          .filter((m) => m.name.trim())
          .map((m) => ({
            ...m,
            year: m.year ? Number(m.year) : undefined,
          }));
      }

      const { data } = await api.post('/registrations', payload);
      toast.success(data.message || 'Registration confirmed!');
      setShowRegModal(false);
      await loadEvent();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Registration failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <LoadingSpinner label="Loading event details..." />
      </div>
    );
  }

  if (errorMsg || !event) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <div className="card-surface p-10">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">Event Unavailable</h2>
          <p className="mt-1 text-sm text-slate-600">{errorMsg}</p>
          <Link to="/events" className="btn-primary mt-5">
            Back to Explore Events
          </Link>
        </div>
      </div>
    );
  }

  const poster =
    event.posterUrl && event.posterUrl.trim()
      ? event.posterUrl
      : FALLBACK_POSTERS[event.category] || FALLBACK_POSTERS.Other;

  const availableSeats = Math.max(0, event.maxCapacity - (event.registeredCount || 0));
  const fillPercent = Math.min(
    100,
    Math.round(((event.registeredCount || 0) / event.maxCapacity) * 100)
  );

  const isExternalReg = event.registrationType === 'external';
  const canStudentRegister =
    user?.role === 'student' && !myRegistration && eligibility.eligible && !isExternalReg;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </button>

      <div className="card-surface overflow-hidden">
        <div className="relative h-64 w-full bg-slate-900 sm:h-80">
          <img src={poster} alt={event.title} className="h-full w-full object-cover opacity-85" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/35 to-transparent" />
          <div className="absolute bottom-6 left-6 right-6 text-white">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-indigo-600 px-3 py-1 text-xs font-semibold">
                {event.category}
              </span>
              <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-slate-900">
                {event.eventScope}
              </span>
              <StatusBadge status={event.status} />
            </div>
            <h1 className="mt-3 text-2xl font-extrabold sm:text-4xl">{event.title}</h1>
            <p className="mt-1 text-sm text-slate-200">
              Hosted by {event.department?.name} ({event.department?.code})
            </p>
          </div>
        </div>

        <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-3">
          {/* Main Details */}
          <div className="space-y-6 lg:col-span-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">About This Event</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                {event.description}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
              <h3 className="text-sm font-bold text-slate-900">Eligibility Requirements</h3>
              <p className="mt-1.5 text-sm text-slate-600">{event.eligibilityCriteria}</p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <span className="rounded-lg bg-white px-2.5 py-1 font-medium text-slate-700 ring-1 ring-slate-200">
                  Departments:{' '}
                  {event.eligibleDepartments?.length > 0
                    ? event.eligibleDepartments.map((d) => d.code).join(', ')
                    : event.eventScope === 'Intra-department'
                    ? `${event.department?.code} Only`
                    : 'All Departments'}
                </span>
                <span className="rounded-lg bg-white px-2.5 py-1 font-medium text-slate-700 ring-1 ring-slate-200">
                  Academic Years:{' '}
                  {event.eligibleYears?.length > 0
                    ? event.eligibleYears.map((y) => `Year ${y}`).join(', ')
                    : 'All Years'}
                </span>
              </div>
            </div>

            {event.registrationInstructions && (
              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-5">
                <h3 className="text-sm font-bold text-indigo-950">Registration Instructions</h3>
                <p className="mt-1.5 whitespace-pre-line text-sm text-indigo-900/80">
                  {event.registrationInstructions}
                </p>
              </div>
            )}
          </div>

          {/* Right Sidebar: Metadata + Registration Action */}
          <div className="space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Registration Fee
                </span>
                <span className="text-xl font-extrabold text-indigo-700">
                  {formatFee(event.registrationFee)}
                </span>
              </div>

              <dl className="mt-4 space-y-3.5 text-xs">
                <div className="flex items-start gap-2.5">
                  <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                  <div>
                    <dt className="font-semibold text-slate-700">Event Date & Time</dt>
                    <dd className="text-slate-600">
                      {formatDate(event.eventDate)} • {event.startTime} – {event.endTime}
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                  <div>
                    <dt className="font-semibold text-slate-700">Venue</dt>
                    <dd className="text-slate-600">{event.venue}</dd>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  <div>
                    <dt className="font-semibold text-slate-700">Registration Deadline</dt>
                    <dd className="text-slate-600">{formatDate(event.registrationDeadline)}</dd>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                  <div>
                    <dt className="font-semibold text-slate-700">Department</dt>
                    <dd className="text-slate-600">{event.department?.name}</dd>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <User className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                  <div>
                    <dt className="font-semibold text-slate-700">Organizer</dt>
                    <dd className="text-slate-600">
                      {event.organizer?.name}
                      <br />
                      <span className="text-slate-400">{event.organizer?.email}</span>
                    </dd>
                  </div>
                </div>

                <div className="pt-1">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="flex items-center gap-1.5 text-slate-700">
                      <Users className="h-4 w-4 text-indigo-600" />
                      Seat Availability
                    </span>
                    <span className="text-slate-900">
                      {availableSeats} / {event.maxCapacity} left
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all"
                      style={{ width: `${fillPercent}%` }}
                    />
                  </div>
                </div>
              </dl>

              {/* Action CTA */}
              <div className="mt-6 border-t border-slate-100 pt-5">
                {!isAuthenticated ? (
                  <div className="space-y-2 text-center">
                    <Link to="/login" className="btn-primary w-full">
                      Sign In as Student to Register
                    </Link>
                    <p className="text-[11px] text-slate-500">
                      New here?{' '}
                      <Link to="/register" className="font-semibold text-indigo-600">
                        Register account
                      </Link>
                    </p>
                  </div>
                ) : user?.role !== 'student' ? (
                  <div className="rounded-xl bg-slate-100 p-3 text-center text-xs font-medium text-slate-600">
                    Logged in as <strong className="uppercase">{user.role}</strong>. Student
                    registration is available to student accounts.
                  </div>
                ) : myRegistration ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      <span>You are registered ({myRegistration.status})</span>
                    </div>
                    <Link to="/student/registrations" className="btn-secondary w-full text-xs">
                      Manage My Registration
                    </Link>
                  </div>
                ) : isExternalReg && event.externalRegistrationUrl ? (
                  <a
                    href={event.externalRegistrationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary w-full"
                  >
                    Open External Registration
                    <ExternalLink className="h-4 w-4" />
                  </a>
                ) : canStudentRegister ? (
                  <button
                    type="button"
                    onClick={() => setShowRegModal(true)}
                    className="btn-primary w-full py-3"
                  >
                    Register Now
                  </button>
                ) : (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-800">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <span>{eligibility.reason || 'Registration is unavailable.'}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Registration Modal */}
      {showRegModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-extrabold text-slate-900">Register for {event.title}</h3>
            <p className="mt-1 text-xs text-slate-500">
              Complete your registration details below.
            </p>

            <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-4">
              {event.registrationType === 'both' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Registration Mode
                  </label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRegType('individual')}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                        regType === 'individual'
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      Individual
                    </button>
                    <button
                      type="button"
                      onClick={() => setRegType('team')}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                        regType === 'team'
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      Team ({event.minTeamSize}–{event.maxTeamSize})
                    </button>
                  </div>
                </div>
              )}

              {regType === 'team' && (
                <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Team Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      placeholder="e.g., Quantum Coders"
                      className="input-field mt-1"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700">
                        Teammates (Team size {event.minTeamSize}–{event.maxTeamSize} including you)
                      </span>
                      <button
                        type="button"
                        onClick={addTeamMember}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Member
                      </button>
                    </div>

                    <div className="mt-2 space-y-3">
                      {teamMembers.map((member, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-slate-200 bg-white p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-500">
                              Member #{idx + 1}
                            </span>
                            {teamMembers.length > Math.max(0, event.minTeamSize - 1) && (
                              <button
                                type="button"
                                onClick={() => removeTeamMember(idx)}
                                className="text-rose-500 hover:text-rose-700"
                                aria-label="Remove team member"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                          <div className="grid gap-2 sm:grid-cols-2">
                            <input
                              type="text"
                              required
                              placeholder="Full Name *"
                              value={member.name}
                              onChange={(e) => updateMemberField(idx, 'name', e.target.value)}
                              className="input-field py-1.5 text-xs"
                            />
                            <input
                              type="text"
                              placeholder="Reg. No."
                              value={member.registrationNumber}
                              onChange={(e) =>
                                updateMemberField(idx, 'registrationNumber', e.target.value)
                              }
                              className="input-field py-1.5 text-xs uppercase"
                            />
                            <input
                              type="email"
                              placeholder="Email"
                              value={member.email}
                              onChange={(e) => updateMemberField(idx, 'email', e.target.value)}
                              className="input-field py-1.5 text-xs"
                            />
                            <input
                              type="text"
                              placeholder="Department (e.g. CSE)"
                              value={member.department}
                              onChange={(e) => updateMemberField(idx, 'department', e.target.value)}
                              className="input-field py-1.5 text-xs"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Notes / Special Requirements (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any project topic or dietary/accessibility note..."
                  className="input-field mt-1"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRegModal(false)}
                  className="btn-secondary"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn-primary">
                  {submitting ? 'Confirming...' : 'Confirm Registration'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
