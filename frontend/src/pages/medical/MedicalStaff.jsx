import { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';

const roleDefaults = {
  Owner: { billing: true, inventory: true, prescriptionVerification: true, purchase: true, reports: true, customerManagement: true },
  Pharmacist: { billing: true, inventory: true, prescriptionVerification: true, purchase: false, reports: false, customerManagement: true },
  Cashier: { billing: true, inventory: false, prescriptionVerification: false, purchase: false, reports: false, customerManagement: true },
  'Inventory Manager': { billing: false, inventory: true, prescriptionVerification: false, purchase: true, reports: true, customerManagement: false },
};

export default function MedicalStaff() {
  const [staff, setStaff] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    username: '',
    password: '',
    role: 'Pharmacist',
    pharmacistRegNo: '',
    mobile: '',
    permissions: roleDefaults.Pharmacist,
  });
  const [error, setError] = useState('');

  async function load() {
    const res = await apiRequest('/medical/staff', { role: 'partner' });
    setStaff(res.staff || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAdd(e) {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/medical/staff', { method: 'POST', role: 'partner', body: form });
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Remove this staff member?')) return;
    await apiRequest(`/medical/staff/${id}`, { method: 'DELETE', role: 'partner' });
    await load();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Staff Management</h1>
          <p className="text-sm text-slate-500">Create Owner, Pharmacist, Cashier, and Inventory Manager accounts</p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white"
        >
          <Plus className="h-4 w-4" />
          Add Staff
        </button>
      </div>

      {error && <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Username</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Permissions</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {staff.map((s) => (
              <tr key={s._id}>
                <td className="px-4 py-3 font-semibold text-slate-900">{s.name}</td>
                <td className="px-4 py-3 font-mono text-xs">@{s.username}</td>
                <td className="px-4 py-3 text-xs font-semibold">{s.role}</td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  {Object.entries(s.permissions || {})
                    .filter(([, v]) => v)
                    .map(([k]) => k)
                    .join(', ')}
                </td>
                <td className="px-4 py-3 text-right">
                  <button onClick={() => handleDelete(s._id)} className="p-1.5 text-slate-500 hover:text-rose-600">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Add Pharmacy Staff</h2>
              <button onClick={() => setModalOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleAdd} className="space-y-3 text-sm">
              <input required placeholder="Full Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Username *" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input required minLength={6} placeholder="Password *" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value, permissions: roleDefaults[e.target.value] })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              >
                <option value="Pharmacist">Pharmacist</option>
                <option value="Cashier">Cashier</option>
                <option value="Inventory Manager">Inventory Manager</option>
                <option value="Owner">Owner</option>
              </select>
              {form.role === 'Pharmacist' && (
                <input placeholder="Pharmacist Registration No." value={form.pharmacistRegNo} onChange={(e) => setForm({ ...form, pharmacistRegNo: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border px-4 py-2 font-semibold">Cancel</button>
                <button type="submit" className="rounded-xl bg-teal-600 px-5 py-2 font-semibold text-white">Create Staff</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
