import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { UserPlus } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { YEARS } from '../utils/constants';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [departments, setDepartments] = useState([]);
  const [loadingDepts, setLoadingDepts] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState({
    name: '',
    email: '',
    registrationNumber: '',
    department: '',
    year: '2',
    phone: '',
    password: '',
    confirmPassword: '',
  });

  useEffect(() => {
    let active = true;
    const loadDepts = async () => {
      try {
        const { data } = await api.get('/departments');
        if (active) {
          const list = data.departments || [];
          setDepartments(list);
          if (list.length > 0) {
            setForm((p) => ({ ...p, department: p.department || list[0]._id }));
          }
        }
      } catch {
        toast.error('Unable to load departments.');
      } finally {
        if (active) setLoadingDepts(false);
      }
    };
    loadDepts();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (form.password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    if (!form.department) {
      setErrorMsg('Please select your department.');
      return;
    }

    try {
      setSubmitting(true);
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        registrationNumber: form.registrationNumber.trim(),
        department: form.department,
        year: Number(form.year),
        phone: form.phone.trim(),
        password: form.password,
      });
      toast.success('Student account created!');
      navigate('/student/dashboard', { replace: true });
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Registration failed.');
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <div className="card-surface p-8">
        <div className="text-center">
          <h1 className="text-2xl font-extrabold text-slate-900">Student Registration</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Join EventHive to discover and register for campus-wide events
          </p>
        </div>

        {errorMsg && (
          <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700">
              Full Name *
            </label>
            <input
              id="reg-name"
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g., Rohan Sharma"
              className="input-field mt-1.5"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700">
              College Email *
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              placeholder="student@college.edu"
              className="input-field mt-1.5"
            />
          </div>

          <div>
            <label htmlFor="reg-number" className="block text-xs font-semibold text-slate-700">
              Registration Number *
            </label>
            <input
              id="reg-number"
              type="text"
              required
              value={form.registrationNumber}
              onChange={(e) => setForm((p) => ({ ...p, registrationNumber: e.target.value }))}
              placeholder="e.g., EH2024CSE045"
              className="input-field mt-1.5 uppercase"
            />
          </div>

          <div>
            <label htmlFor="reg-dept" className="block text-xs font-semibold text-slate-700">
              Department *
            </label>
            <select
              id="reg-dept"
              required
              disabled={loadingDepts}
              value={form.department}
              onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
              className="input-field mt-1.5"
            >
              {departments.length === 0 ? (
                <option value="">Loading departments...</option>
              ) : (
                departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.code} — {d.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label htmlFor="reg-year" className="block text-xs font-semibold text-slate-700">
              Academic Year *
            </label>
            <select
              id="reg-year"
              required
              value={form.year}
              onChange={(e) => setForm((p) => ({ ...p, year: e.target.value }))}
              className="input-field mt-1.5"
            >
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  Year {y}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-700">
              Phone Number (Optional)
            </label>
            <input
              id="reg-phone"
              type="tel"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              placeholder="+91 98765 43210"
              className="input-field mt-1.5"
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700">
              Password *
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              placeholder="Min 6 characters"
              className="input-field mt-1.5"
            />
          </div>

          <div>
            <label htmlFor="reg-confirm" className="block text-xs font-semibold text-slate-700">
              Confirm Password *
            </label>
            <input
              id="reg-confirm"
              type="password"
              required
              minLength={6}
              value={form.confirmPassword}
              onChange={(e) => setForm((p) => ({ ...p, confirmPassword: e.target.value }))}
              placeholder="Repeat password"
              className="input-field mt-1.5"
            />
          </div>

          <div className="sm:col-span-2 pt-2">
            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
              <UserPlus className="h-4 w-4" />
              {submitting ? 'Creating Account...' : 'Register as Student'}
            </button>
          </div>
        </form>

        <p className="mt-6 text-center text-xs text-slate-500">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">
            Sign in here
          </Link>
        </p>
      </div>
    </div>
  );
}
