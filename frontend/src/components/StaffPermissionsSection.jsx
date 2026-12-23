import { useEffect, useState } from 'react';
import { KeyRound, Plus, ShieldCheck, Trash2, UserCheck } from 'lucide-react';
import { apiRequest } from '../lib/api';

const PERM_LIST = [
  { key: 'billing', label: 'POS Billing' },
  { key: 'inventory', label: 'Inventory & Menu' },
  { key: 'customerManagement', label: 'CRM & Khata' },
  { key: 'bills', label: 'Bills History' },
  { key: 'reports', label: 'Sales Reports' },
  { key: 'purchase', label: 'Purchases / ERP' },
  { key: 'businessTools', label: 'Business Tools' },
  { key: 'settings', label: 'Settings' },
];

const DEFAULT_PERMS = {
  billing: true,
  inventory: false,
  customerManagement: true,
  bills: true,
  reports: false,
  purchase: false,
  businessTools: false,
  settings: false,
};

export default function StaffPermissionsSection() {
  const [staffList, setStaffList] = useState([]);
  const [form, setForm] = useState({
    name: '',
    username: '',
    password: '',
    role: 'Cashier',
    mobile: '',
    permissions: { ...DEFAULT_PERMS },
  });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    try {
      const res = await apiRequest('/staff', { role: 'partner' });
      setStaffList(res.staff || []);
    } catch {
      // ignore if current user is staff without settings permission
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiRequest('/staff', { method: 'POST', role: 'partner', body: form });
      setForm({
        name: '',
        username: '',
        password: '',
        role: 'Cashier',
        mobile: '',
        permissions: { ...DEFAULT_PERMS },
      });
      setNotice('Staff ID, password & permissions created.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function togglePermission(st, permKey) {
    const nextPerms = { ...(st.permissions || {}), [permKey]: !st.permissions?.[permKey] };
    await apiRequest(`/staff/${st._id}`, {
      method: 'PUT',
      role: 'partner',
      body: { permissions: nextPerms },
    });
    await load();
  }

  async function toggleActive(st) {
    await apiRequest(`/staff/${st._id}`, {
      method: 'PUT',
      role: 'partner',
      body: { isActive: !st.isActive },
    });
    await load();
  }

  async function resetPassword(st) {
    const pwd = window.prompt(`Enter new password for ${st.name} (min 4 chars):`);
    if (!pwd || pwd.length < 4) return;
    await apiRequest(`/staff/${st._id}`, {
      method: 'PUT',
      role: 'partner',
      body: { password: pwd },
    });
    setNotice(`Password updated for ${st.name}.`);
  }

  async function deleteStaff(st) {
    if (!window.confirm(`Delete staff account "${st.name}"?`)) return;
    await apiRequest(`/staff/${st._id}`, { method: 'DELETE', role: 'partner' });
    await load();
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-5 w-5 text-indigo-600" />
        <div>
          <h2 className="text-sm font-bold text-slate-900">Staff Permissions &amp; Login Accounts</h2>
          <p className="text-xs text-slate-500">
            Create Staff ID &amp; Password and control which screens they can access on Web &amp; Mobile App
          </p>
        </div>
      </div>

      {error && <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>}
      {notice && <div className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{notice}</div>}

      <form onSubmit={handleCreate} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="grid gap-3 sm:grid-cols-5">
          <input
            required
            placeholder="Staff Name *"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
          />
          <input
            required
            placeholder="Staff Username *"
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
          />
          <input
            required
            type="password"
            placeholder="Password (min 4) *"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
          />
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="Cashier">Cashier</option>
            <option value="Manager">Manager</option>
            <option value="Inventory Manager">Inventory Manager</option>
            <option value="Pharmacist">Pharmacist</option>
            <option value="Staff">Staff</option>
          </select>
          <input
            placeholder="Mobile (optional)"
            value={form.mobile}
            onChange={(e) => setForm({ ...form, mobile: e.target.value })}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <span className="text-xs font-bold text-slate-700">Permissions:</span>
          {PERM_LIST.map((p) => (
            <label key={p.key} className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={!!form.permissions[p.key]}
                onChange={() =>
                  setForm({
                    ...form,
                    permissions: { ...form.permissions, [p.key]: !form.permissions[p.key] },
                  })
                }
              />
              {p.label}
            </label>
          ))}
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5" /> Create Staff Account
        </button>
      </form>

      {staffList.length > 0 && (
        <div className="space-y-2.5">
          {staffList.map((st) => (
            <div key={st._id} className="rounded-xl border border-slate-200 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-slate-600" />
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {st.name} <span className="text-xs font-normal text-slate-500">({st.role})</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      Staff Username: <span className="font-mono font-bold text-slate-800">{st.username}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleActive(st)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      st.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {st.isActive ? 'Active' : 'Inactive'}
                  </button>
                  <button
                    type="button"
                    onClick={() => resetPassword(st)}
                    title="Reset Staff Password"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <KeyRound className="h-3 w-3" /> Reset Pass
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteStaff(st)}
                    className="rounded-lg p-1 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {PERM_LIST.map((p) => {
                  const enabled = !!st.permissions?.[p.key];
                  return (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => togglePermission(st, p.key)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        enabled
                          ? 'bg-indigo-600 text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      {enabled ? '✓ ' : ''}{p.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
