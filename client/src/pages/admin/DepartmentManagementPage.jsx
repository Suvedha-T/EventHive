import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Building2, Plus, Edit3, Power, Trash2, UserPlus } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import ConfirmModal from '../../components/ConfirmModal';

export default function DepartmentManagementPage() {
  const [departments, setDepartments] = useState([]);
  const [organizers, setOrganizers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showFormModal, setShowFormModal] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [form, setForm] = useState({ name: '', code: '', description: '', assignedOrganizers: [] });
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [deptRes, userRes] = await Promise.all([
        api.get('/departments?includeInactive=true'),
        api.get('/users?role=organizer&limit=100'),
      ]);
      setDepartments(deptRes.data.departments || []);
      setOrganizers(userRes.data.users || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load departments.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setEditingDept(null);
    setForm({ name: '', code: '', description: '', assignedOrganizers: [] });
    setShowFormModal(true);
  };

  const openEditModal = (dept) => {
    setEditingDept(dept);
    setForm({
      name: dept.name,
      code: dept.code,
      description: dept.description || '',
      assignedOrganizers: (dept.assignedOrganizers || []).map((o) => o._id || o),
    });
    setShowFormModal(true);
  };

  const toggleOrganizer = (orgId) => {
    setForm((prev) => ({
      ...prev,
      assignedOrganizers: prev.assignedOrganizers.includes(orgId)
        ? prev.assignedOrganizers.filter((id) => id !== orgId)
        : [...prev.assignedOrganizers, orgId],
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      if (editingDept) {
        await api.put(`/departments/${editingDept._id}`, form);
        toast.success('Department updated.');
      } else {
        await api.post('/departments', form);
        toast.success('Department created.');
      }
      setShowFormModal(false);
      await loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save department.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (dept) => {
    try {
      await api.put(`/departments/${dept._id}`, { isActive: !dept.isActive });
      toast.success(`Department ${dept.isActive ? 'deactivated' : 'activated'}.`);
      await loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      setSaving(true);
      await api.delete(`/departments/${deleteTarget._id}`);
      toast.success('Department deleted.');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading departments..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Department Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Create academic departments, assign department organizers, and safely toggle active status.
          </p>
        </div>
        <button type="button" onClick={openCreateModal} className="btn-primary text-xs">
          <Plus className="h-4 w-4" />
          Add Department
        </button>
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {departments.map((dept) => (
          <div key={dept._id} className="card-surface flex flex-col justify-between p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-extrabold text-indigo-700">
                  <Building2 className="h-3.5 w-3.5" />
                  {dept.code}
                </span>
                <StatusBadge status={dept.isActive ? 'Active' : 'Inactive'} />
              </div>

              <h3 className="mt-3 text-lg font-bold text-slate-900">{dept.name}</h3>
              <p className="mt-1 text-xs text-slate-500">
                {dept.description || 'No description provided.'}
              </p>

              <div className="mt-4 border-t border-slate-100 pt-3 text-xs">
                <p className="font-semibold text-slate-700">
                  Assigned Organizers ({dept.assignedOrganizers?.length || 0})
                </p>
                {dept.assignedOrganizers?.length > 0 ? (
                  <ul className="mt-1 space-y-1 text-slate-600">
                    {dept.assignedOrganizers.map((org) => (
                      <li key={org._id}>
                        • {org.name} ({org.email})
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-slate-400">No organizer assigned yet.</p>
                )}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => openEditModal(dept)}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit / Organizers
              </button>
              <button
                type="button"
                onClick={() => handleToggleActive(dept)}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <Power className="h-3.5 w-3.5" />
                {dept.isActive ? 'Deactivate' : 'Activate'}
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(dept)}
                className="btn-danger px-2.5 py-1.5 text-xs"
                aria-label="Delete department"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Create/Edit Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-extrabold text-slate-900">
              {editingDept ? 'Edit Department' : 'Create Department'}
            </h3>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Department Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g., Computer Science & Engineering"
                  className="input-field mt-1"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Department Code *
                </label>
                <input
                  type="text"
                  required
                  value={form.code}
                  onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                  placeholder="e.g., CSE"
                  className="input-field mt-1 uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  className="input-field mt-1"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <UserPlus className="h-3.5 w-3.5 text-indigo-600" />
                  Assign Organizers
                </label>
                {organizers.length === 0 ? (
                  <p className="mt-1 text-xs text-slate-400">
                    No organizer accounts exist yet. Create organizers in User Management.
                  </p>
                ) : (
                  <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2.5">
                    {organizers.map((org) => (
                      <label
                        key={org._id}
                        className="flex cursor-pointer items-center gap-2 rounded-lg p-1.5 text-xs hover:bg-slate-50"
                      >
                        <input
                          type="checkbox"
                          checked={form.assignedOrganizers.includes(org._id)}
                          onChange={() => toggleOrganizer(org._id)}
                          className="rounded border-slate-300 text-indigo-600"
                        />
                        <span className="font-semibold text-slate-800">{org.name}</span>
                        <span className="text-slate-400">({org.email})</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Saving...' : 'Save Department'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Department?"
        message={`Delete "${deleteTarget?.name}" (${deleteTarget?.code})? If events or users reference it, deletion will be blocked to preserve integrity and you should deactivate it instead.`}
        confirmLabel="Delete"
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
