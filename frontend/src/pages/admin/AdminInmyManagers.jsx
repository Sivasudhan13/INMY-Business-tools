import { useEffect, useState } from 'react';
import { BadgeIndianRupee, Pencil, Plus, Trash2, Upload, UserCog, X } from 'lucide-react';
import { apiRequest, resolveMediaUrl } from '../../lib/api';
import { compressImage, formatBytes } from '../../lib/imageCompressor';
import { formatCurrency } from '../../lib/exportUtils';

const emptyForm = {
  name: '',
  roleTitle: 'INMY Manager',
  mobile: '',
  email: '',
  username: '',
  password: '',
  commissionPercentage: '10',
  isActive: true,
  permissions: {
    manageStaff: true,
    createStaff: true,
    manageStores: true,
    viewFullFinancials: true,
    viewServerCosts: true,
    handleSupportEscalations: true,
    payStaffCommission: true,
  },
};

export default function AdminInmyManagers() {
  const [managers, setManagers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoInfo, setPhotoInfo] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await apiRequest('/inmy-manager/admin/list', { role: 'admin' });
      setManagers(res.managers || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setPhotoFile(null);
    setPhotoInfo('');
    setModalOpen(true);
  }

  function openEdit(m) {
    setEditing(m);
    setForm({
      name: m.name || '',
      roleTitle: m.roleTitle || 'INMY Manager',
      mobile: m.mobile || '',
      email: m.email || '',
      username: m.username || '',
      password: '',
      commissionPercentage: String(m.commissionPercentage ?? 10),
      isActive: m.isActive !== false,
      permissions: { ...emptyForm.permissions, ...(m.permissions || {}) },
    });
    setPhotoFile(null);
    setPhotoInfo('');
    setModalOpen(true);
  }

  async function handlePhotoSelect(e) {
    const raw = e.target.files?.[0];
    if (!raw) return;
    try {
      const res = await compressImage(raw, { maxDimension: 400, targetMaxKB: 35 });
      setPhotoFile(res.file);
      setPhotoInfo(`Compressed: ${formatBytes(res.originalSize)} → ${formatBytes(res.compressedSize)}`);
    } catch {
      setPhotoFile(raw);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMsg('');
    try {
      const fd = new FormData();
      fd.append('name', form.name);
      fd.append('roleTitle', form.roleTitle);
      fd.append('mobile', form.mobile);
      fd.append('email', form.email);
      fd.append('username', form.username);
      if (form.password) fd.append('password', form.password);
      fd.append('commissionPercentage', form.commissionPercentage);
      fd.append('isActive', String(form.isActive));
      fd.append('permissions', JSON.stringify(form.permissions));
      if (photoFile) fd.append('photo', photoFile);

      if (editing) {
        await apiRequest(`/inmy-manager/admin/${editing._id}`, {
          method: 'PUT',
          role: 'admin',
          body: fd,
          isFormData: true,
        });
        setMsg(`Updated INMY Manager "${form.name}".`);
      } else {
        await apiRequest('/inmy-manager/admin', {
          method: 'POST',
          role: 'admin',
          body: fd,
          isFormData: true,
        });
        setMsg(`Created INMY Manager "${form.name}".`);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handlePayout(m) {
    const pending = m.financials?.pendingPayout || 0;
    const amtStr = window.prompt(`Enter payout amount for ${m.name} (Pending: ₹${pending}):`, String(pending));
    if (!amtStr) return;
    const amount = Number(amtStr);
    if (amount <= 0) return;
    await apiRequest(`/inmy-manager/admin/${m._id}/payout`, {
      method: 'POST',
      role: 'admin',
      body: { amount },
    });
    setMsg(`Paid ₹${amount.toFixed(2)} to ${m.name}.`);
    await load();
  }

  async function handleDelete(m) {
    if (!window.confirm(`Delete INMY Manager "${m.name}"?`)) return;
    await apiRequest(`/inmy-manager/admin/${m._id}`, { method: 'DELETE', role: 'admin' });
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">INMY Managers</h1>
          <p className="text-sm text-slate-500">
            Create INMY Managers (e.g. Pavi), assign roles &amp; permissions, and manage their 10% store commission
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-700"
        >
          <Plus className="h-4 w-4" /> Add INMY Manager
        </button>
      </div>

      {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{msg}</div>}
      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      <div className="grid gap-4 md:grid-cols-2">
        {loading ? (
          <div className="text-sm text-slate-500">Loading managers...</div>
        ) : managers.length === 0 ? (
          <div className="text-sm text-slate-500">No INMY Managers created yet.</div>
        ) : (
          managers.map((m) => {
            const f = m.financials || {};
            return (
              <div key={m._id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className="flex flex-col items-center">
                      {m.photoUrl ? (
                        <img src={resolveMediaUrl(m.photoUrl)} alt={m.name} className="h-14 w-14 rounded-full object-cover border-2 border-violet-300" />
                      ) : (
                        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-violet-100 text-violet-700">
                          <UserCog className="h-6 w-6" />
                        </div>
                      )}
                      <span className="mt-1.5 rounded-full border border-violet-300 bg-violet-100 px-2.5 py-0.5 text-[10px] font-bold text-violet-800 shadow-[0_4px_12px_rgba(167,139,250,0.55)]">
                        {m.roleTitle || 'INMY Manager'}
                      </span>
                    </div>
                    <div>
                      <div className="text-base font-bold text-slate-900">{m.name}</div>
                      <div className="text-xs text-slate-500">@{m.username} • {m.mobile}</div>
                      <div className="mt-1 text-xs font-semibold text-violet-700">
                        {f.staffCount || 0} Staff • {f.storesCount || 0} Stores • {m.commissionPercentage}% Share
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => handlePayout(m)} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white">
                      <BadgeIndianRupee className="h-3.5 w-3.5" /> Pay
                    </button>
                    <button type="button" onClick={() => openEdit(m)} className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100">
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => handleDelete(m)} className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                  <div>
                    <div className="text-slate-500">Net Profit</div>
                    <div className="font-bold text-slate-900">{formatCurrency(f.netIncome || 0, '₹')}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Earned ({m.commissionPercentage}%)</div>
                    <div className="font-bold text-emerald-700">{formatCurrency(f.totalManagerEarned || 0, '₹')}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Pending Payout</div>
                    <div className="font-extrabold text-orange-600">{formatCurrency(f.pendingPayout || 0, '₹')}</div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl my-8">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">{editing ? 'Edit INMY Manager' : 'Create INMY Manager'}</h2>
              <button type="button" onClick={() => setModalOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required placeholder="Manager Name (e.g. Pavi) *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input placeholder="Role Label (e.g. INMY Manager)" value={form.roleTitle} onChange={(e) => setForm({ ...form, roleTitle: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input required placeholder="Mobile *" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="number" min="0" max="100" step="0.5" required placeholder="Commission %" value={form.commissionPercentage} onChange={(e) => setForm({ ...form, commissionPercentage: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required disabled={!!editing} placeholder="Username *" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-100" />
                <input required={!editing} type="text" placeholder={editing ? 'New Password (optional)' : 'Password *'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Profile Photo (Compressed)</label>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-600">
                  <Upload className="h-4 w-4" />
                  <span>{photoFile ? photoFile.name : 'Upload Photo'}</span>
                  <input type="file" accept="image/*" className="hidden" onChange={handlePhotoSelect} />
                </label>
                {photoInfo && <p className="mt-1 text-[11px] text-emerald-700">{photoInfo}</p>}
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5 text-xs">
                <div className="font-bold text-slate-700">Manager Roles &amp; Permissions</div>
                {[
                  { key: 'manageStaff', label: 'Manage INMY Staff Team' },
                  { key: 'createStaff', label: 'Create New INMY Staff' },
                  { key: 'manageStores', label: 'Manage All Stores Under Staff' },
                  { key: 'viewFullFinancials', label: 'View Full Store Financials & Profit' },
                  { key: 'viewServerCosts', label: 'View Server / DB / Hosting Cost Deductions' },
                  { key: 'handleSupportEscalations', label: 'Handle Escalated Store Support Calls' },
                ].map((perm) => (
                  <label key={perm.key} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(form.permissions[perm.key])}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          permissions: { ...form.permissions, [perm.key]: e.target.checked },
                        })
                      }
                    />
                    <span>{perm.label}</span>
                  </label>
                ))}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-xl bg-violet-600 px-5 py-2 text-xs font-semibold text-white">
                  {saving ? 'Saving...' : editing ? 'Update Manager' : 'Create Manager'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
