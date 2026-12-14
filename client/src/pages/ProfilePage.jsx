import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Save, KeyRound, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { getApiErrorMessage } from '../services/api';
import { YEARS } from '../utils/constants';

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const [departments, setDepartments] = useState([]);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    bio: user?.bio || '',
    year: user?.year || 1,
    department: user?.department?._id || user?.department || '',
    currentPassword: '',
    newPassword: '',
  });

  useEffect(() => {
    if (user?.role === 'student') {
      api
        .get('/departments')
        .then(({ data }) => setDepartments(data.departments || []))
        .catch(() => {});
    }
  }, [user?.role]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload = {
        name: form.name,
        phone: form.phone,
        bio: form.bio,
      };
      if (user?.role === 'student') {
        payload.year = Number(form.year);
        if (form.department) payload.department = form.department;
      }
      if (form.newPassword) {
        payload.currentPassword = form.currentPassword;
        payload.newPassword = form.newPassword;
      }
      await updateProfile(payload);
      setForm((p) => ({ ...p, currentPassword: '', newPassword: '' }));
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">My Profile</h1>
        <p className="mt-1 text-sm text-slate-500">
          View your account credentials and update permitted profile details.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card-surface p-6">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <UserCheck className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900">{user?.name}</h2>
          <p className="text-sm text-slate-500">{user?.email}</p>

          <dl className="mt-6 space-y-3 border-t border-slate-100 pt-4 text-xs">
            <div className="flex justify-between">
              <dt className="font-medium text-slate-500">Role</dt>
              <dd className="font-bold uppercase text-indigo-700">{user?.role}</dd>
            </div>
            {user?.registrationNumber && (
              <div className="flex justify-between">
                <dt className="font-medium text-slate-500">Registration No.</dt>
                <dd className="font-semibold text-slate-800">{user.registrationNumber}</dd>
              </div>
            )}
            {user?.department && (
              <div className="flex justify-between">
                <dt className="font-medium text-slate-500">Department</dt>
                <dd className="font-semibold text-slate-800">
                  {user.department.code} — {user.department.name}
                </dd>
              </div>
            )}
            {user?.year && (
              <div className="flex justify-between">
                <dt className="font-medium text-slate-500">Academic Year</dt>
                <dd className="font-semibold text-slate-800">Year {user.year}</dd>
              </div>
            )}
          </dl>
        </div>

        <form onSubmit={handleSubmit} className="card-surface space-y-5 p-6 lg:col-span-2">
          <h3 className="text-base font-bold text-slate-900">Edit Account Information</h3>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Full Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                className="input-field mt-1.5"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Phone</label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                className="input-field mt-1.5"
              />
            </div>

            {user?.role === 'student' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Department</label>
                  <select
                    value={form.department}
                    onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                    className="input-field mt-1.5"
                  >
                    {departments.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.code} — {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Academic Year
                  </label>
                  <select
                    value={form.year}
                    onChange={(e) => setForm((p) => ({ ...p, year: Number(e.target.value) }))}
                    className="input-field mt-1.5"
                  >
                    {YEARS.map((y) => (
                      <option key={y} value={y}>
                        Year {y}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">Bio / Interests</label>
              <textarea
                rows={3}
                value={form.bio}
                onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
                placeholder="Share your technical or extracurricular interests..."
                className="input-field mt-1.5"
              />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <KeyRound className="h-4 w-4" />
              Change Password (Optional)
            </div>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Current Password
                </label>
                <input
                  type="password"
                  value={form.currentPassword}
                  onChange={(e) => setForm((p) => ({ ...p, currentPassword: e.target.value }))}
                  className="input-field mt-1.5"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">New Password</label>
                <input
                  type="password"
                  minLength={6}
                  value={form.newPassword}
                  onChange={(e) => setForm((p) => ({ ...p, newPassword: e.target.value }))}
                  className="input-field mt-1.5"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="btn-primary">
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
