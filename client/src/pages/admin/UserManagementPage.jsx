import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { UserPlus, Search } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';

export default function UserManagementPage() {
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'organizer',
    department: '',
    phone: '',
  });

  const loadUsersAndDepts = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ limit: '50' });
      if (roleFilter) params.set('role', roleFilter);
      if (search.trim()) params.set('search', search.trim());

      const [usersRes, deptsRes] = await Promise.all([
        api.get(`/users?${params.toString()}`),
        api.get('/departments'),
      ]);
      setUsers(usersRes.data.users || []);
      const deptList = deptsRes.data.departments || [];
      setDepartments(deptList);
      if (deptList.length > 0 && !form.department) {
        setForm((p) => ({ ...p, department: deptList[0]._id }));
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to fetch users.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(loadUsersAndDepts, 200);
    return () => clearTimeout(t);
  }, [roleFilter, search]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      setCreating(true);
      await api.post('/users', {
        ...form,
        department: form.role === 'admin' ? undefined : form.department,
      });
      toast.success(`${form.role} account created.`);
      setShowCreateModal(false);
      setForm({
        name: '',
        email: '',
        password: '',
        role: 'organizer',
        department: departments[0]?._id || '',
        phone: '',
      });
      await loadUsersAndDepts();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create user.'));
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (u) => {
    try {
      await api.patch(`/users/${u._id}`, { isActive: !u.isActive });
      toast.success(`User ${u.isActive ? 'deactivated' : 'activated'}.`);
      await loadUsersAndDepts();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleAssignDepartment = async (u, deptId) => {
    try {
      await api.patch(`/users/${u._id}`, { department: deptId || null });
      toast.success('Department updated.');
      await loadUsersAndDepts();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">User Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Provision organizer and admin accounts, assign departments, and manage access.
          </p>
        </div>
        <button type="button" onClick={() => setShowCreateModal(true)} className="btn-primary text-xs">
          <UserPlus className="h-4 w-4" />
          Create Organizer / Admin
        </button>
      </div>

      <div className="card-surface flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or reg no..."
            className="input-field pl-10"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="input-field sm:w-48"
        >
          <option value="">All Roles</option>
          <option value="student">Students</option>
          <option value="organizer">Organizers</option>
          <option value="admin">Admins</option>
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading users..." />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u._id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3.5">
                    <p className="font-bold text-slate-900">{u.name}</p>
                    <p className="text-slate-500">
                      {u.email}
                      {u.registrationNumber ? ` • ${u.registrationNumber}` : ''}
                    </p>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-bold uppercase text-indigo-700">
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    {u.role === 'admin' ? (
                      <span className="text-slate-400">Campus-wide</span>
                    ) : (
                      <select
                        value={u.department?._id || ''}
                        onChange={(e) => handleAssignDepartment(u, e.target.value)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                      >
                        <option value="">Unassigned</option>
                        {departments.map((d) => (
                          <option key={d._id} value={d._id}>
                            {d.code} — {d.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={u.isActive ? 'Active' : 'Inactive'} />
                  </td>
                  <td className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(u)}
                      className="btn-secondary px-3 py-1 text-xs"
                    >
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create User Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-extrabold text-slate-900">Create Privileged Account</h3>
            <form onSubmit={handleCreateUser} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Full Name *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  className="input-field mt-1"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Email *</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  className="input-field mt-1"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Role *</label>
                <select
                  value={form.role}
                  onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                  className="input-field mt-1"
                >
                  <option value="organizer">Department Organizer</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              {form.role === 'organizer' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Assigned Department *
                  </label>
                  <select
                    required
                    value={form.department}
                    onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                    className="input-field mt-1"
                  >
                    {departments.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.code} — {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Initial Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                  className="input-field mt-1"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={creating} className="btn-primary">
                  {creating ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
