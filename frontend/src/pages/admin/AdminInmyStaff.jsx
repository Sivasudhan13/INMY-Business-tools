import { useEffect, useState } from 'react';
import { BadgeIndianRupee, Pencil, PhoneCall, Plus, Server, Share2, Trash2, Upload, UserCheck, X } from 'lucide-react';
import { apiRequest, resolveMediaUrl } from '../../lib/api';
import { compressImage, formatBytes } from '../../lib/imageCompressor';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';
import PrivatePayoutsPanel from '../../components/PrivatePayoutsPanel';
import AdminStaffDetailModal from '../../components/AdminStaffDetailModal';
import AdminDemoSenderPanel from '../../components/AdminDemoSenderPanel';
import StaffShareModal from '../../components/StaffShareModal';

const emptyForm = {
  name: '',
  mobile: '',
  email: '',
  username: '',
  password: '',
  commissionPercentage: '10',
  isActive: true,
  permissions: {
    createPartner: true,
    managePartner: true,
    viewEarnings: true,
  },
};

export default function AdminInmyStaff() {
  const [staffList, setStaffList] = useState([]);
  const [managers, setManagers] = useState([]);
  const [detailStaff, setDetailStaff] = useState(null);
  const [shareStaff, setShareStaff] = useState(null);
  const [infraCosts, setInfraCosts] = useState({
    databaseCost: '0',
    serverCost: '0',
    adminServerCost: '0',
    backendCost: '0',
    hostingCost: '0',
  });
  const [infraCostPerShop, setInfraCostPerShop] = useState(0);
  const [payouts, setPayouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoInfo, setPhotoInfo] = useState('');
  const [saving, setSaving] = useState(false);

  const [payoutModal, setPayoutModal] = useState(null);
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutNote, setPayoutNote] = useState('');

  async function load() {
    setLoading(true);
    try {
      const [res, opsRes] = await Promise.all([
        apiRequest('/inmy-staff/admin/list', { role: 'admin' }),
        apiRequest('/ops/admin/followups', { role: 'admin' }).catch(() => ({ managers: [] })),
      ]);
      setStaffList(res.staff || []);
      setManagers(opsRes.managers || []);
      setPayouts(res.payouts || []);
      setInfraCostPerShop(Number(res.infraCostPerShop || 0));
      if (res.infraCosts) {
        setInfraCosts({
          databaseCost: String(res.infraCosts.databaseCost ?? 0),
          serverCost: String(res.infraCosts.serverCost ?? 0),
          adminServerCost: String(res.infraCosts.adminServerCost ?? 0),
          backendCost: String(res.infraCosts.backendCost ?? 0),
          hostingCost: String(res.infraCosts.hostingCost ?? 0),
        });
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function saveInfraCosts(e) {
    e.preventDefault();
    setMsg('');
    setError('');
    try {
      await apiRequest('/inmy-staff/admin/infra-costs', {
        method: 'PUT',
        role: 'admin',
        body: {
          databaseCost: Number(infraCosts.databaseCost || 0),
          serverCost: Number(infraCosts.serverCost || 0),
          adminServerCost: Number(infraCosts.adminServerCost || 0),
          backendCost: Number(infraCosts.backendCost || 0),
          hostingCost: Number(infraCosts.hostingCost || 0),
        },
      });
      setMsg('Infrastructure cost deductions updated.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setPhotoFile(null);
    setPhotoInfo('');
    setModalOpen(true);
  }

  function openEdit(st) {
    setEditing(st);
    setForm({
      name: st.name || '',
      mobile: st.mobile || '',
      email: st.email || '',
      username: st.username || '',
      password: '',
      commissionPercentage: String(st.commissionPercentage ?? 10),
      isActive: st.isActive !== false,
      permissions: {
        createPartner: st.permissions?.createPartner !== false,
        managePartner: st.permissions?.managePartner !== false,
        viewEarnings: st.permissions?.viewEarnings !== false,
      },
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
      setPhotoInfo('');
    }
  }

  async function handleSaveStaff(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMsg('');
    try {
      const fd = new FormData();
      fd.append('name', form.name);
      fd.append('mobile', form.mobile);
      fd.append('email', form.email);
      fd.append('username', form.username);
      if (form.password) fd.append('password', form.password);
      fd.append('commissionPercentage', form.commissionPercentage);
      fd.append('isActive', String(form.isActive));
      fd.append('permissions', JSON.stringify(form.permissions));
      if (photoFile) fd.append('photo', photoFile);

      if (editing) {
        await apiRequest(`/inmy-staff/admin/${editing._id}`, {
          method: 'PUT',
          role: 'admin',
          body: fd,
          isFormData: true,
        });
        setMsg(`Updated INMY Staff "${form.name}".`);
      } else {
        await apiRequest('/inmy-staff/admin', {
          method: 'POST',
          role: 'admin',
          body: fd,
          isFormData: true,
        });
        setMsg(`Created INMY Staff "${form.name}".`);
        setShareStaff({
          name: form.name,
          username: form.username,
          password: form.password,
          mobile: form.mobile,
        });
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(st) {
    if (!window.confirm(`Delete INMY Staff "${st.name}"?`)) return;
    await apiRequest(`/inmy-staff/admin/${st._id}`, { method: 'DELETE', role: 'admin' });
    await load();
  }

  async function handlePayout(e) {
    e.preventDefault();
    if (!payoutModal) return;
    setError('');
    try {
      await apiRequest(`/inmy-staff/admin/${payoutModal._id}/payout`, {
        method: 'POST',
        role: 'admin',
        body: {
          amount: Number(payoutAmount || 0),
          note: payoutNote,
        },
      });
      setMsg(`Paid ₹${Number(payoutAmount || 0).toFixed(2)} to ${payoutModal.name}.`);
      setPayoutModal(null);
      setPayoutAmount('');
      setPayoutNote('');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">INMY Field Staff &amp; Commission Payouts</h1>
          <p className="text-sm text-slate-500">
            Create INMY Staff accounts, set infrastructure cost deductions, and pay monthly 10% net commission
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
        >
          <Plus className="h-4 w-4" /> Add INMY Staff
        </button>
      </div>

      {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{msg}</div>}
      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      {/* Infrastructure Cost Deduction Card */}
      <form onSubmit={saveInfraCosts} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Server className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Per-Shop Infrastructure Cost Deduction (₹{infraCostPerShop.toFixed(2)} / shop)
              </h2>
              <p className="text-xs text-slate-500">
                Deducted from each shop&apos;s package/percentage income before calculating INMY Staff&apos;s 10% commission
              </p>
            </div>
          </div>
          <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800">
            Save Infra Costs
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-5">
          {[
            { key: 'databaseCost', label: 'Database Cost (₹)' },
            { key: 'serverCost', label: 'Server Cost (₹)' },
            { key: 'adminServerCost', label: 'Admin Server Cost (₹)' },
            { key: 'backendCost', label: 'Backend Cost (₹)' },
            { key: 'hostingCost', label: 'Hosting Cost (₹)' },
          ].map((f) => (
            <div key={f.key}>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">{f.label}</label>
              <input
                type="number"
                min="0"
                step="any"
                value={infraCosts[f.key]}
                onChange={(e) => setInfraCosts({ ...infraCosts, [f.key]: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          ))}
        </div>
      </form>

      {/* INMY Staff Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Staff</th>
                <th className="px-4 py-3">Permissions</th>
                <th className="px-4 py-3">Shops</th>
                <th className="px-4 py-3">Gross Income</th>
                <th className="px-4 py-3">Net (After Infra)</th>
                <th className="px-4 py-3">Commission</th>
                <th className="px-4 py-3">Pending Payout</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-500">Loading INMY Staff...</td></tr>
              ) : staffList.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-500">No INMY Staff created yet.</td></tr>
              ) : (
                staffList.map((st) => {
                  const e = st.earnings || {};
                  return (
                    <tr key={st._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setDetailStaff(st)}
                          className="flex items-center gap-3 text-left group"
                          title="Click to view full profile, attendance, analytics & completed websites"
                        >
                          {st.photoUrl ? (
                            <img src={resolveMediaUrl(st.photoUrl)} alt={st.name} className="h-10 w-10 rounded-full object-cover border" />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-100 text-orange-700 font-bold">
                              <UserCheck className="h-4 w-4" />
                            </div>
                          )}
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-slate-900 group-hover:text-orange-600 group-hover:underline">{st.name}</span>
                              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${st.attendanceStatus === 'PRESENT' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                                {st.attendanceStatus || 'ABSENT'}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500">@{st.username} • {st.mobile}</div>
                          </div>
                        </button>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="flex flex-wrap gap-1">
                          {st.permissions?.createPartner && <span className="rounded bg-blue-50 px-1.5 py-0.5 text-blue-700 font-medium">Create</span>}
                          {st.permissions?.managePartner && <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-700 font-medium">Manage/Solve</span>}
                          {st.permissions?.viewEarnings && <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-700 font-medium">Earnings</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-800">
                        {e.registeredShopsCount || 0} shops
                        <div className="text-[10px] font-normal text-slate-500">
                          Pkg: {e.packageShopsCount || 0} • %: {e.percentageShopsCount || 0}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">{formatCurrency(e.grossIncome || 0, '₹')}</td>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-800">
                        {formatCurrency(e.netIncome || 0, '₹')}
                        <div className="text-[10px] font-normal text-slate-500">-{formatCurrency(e.totalInfraCost || 0, '₹')} infra</div>
                      </td>
                      <td className="px-4 py-3 text-xs font-bold text-emerald-700">
                        {formatCurrency(e.totalEarned || 0, '₹')} ({st.commissionPercentage}%)
                        <div className="text-[10px] font-normal text-slate-500">Paid: {formatCurrency(e.totalPaidOut || 0, '₹')}</div>
                      </td>
                      <td className="px-4 py-3 text-sm font-extrabold text-orange-600">
                        {formatCurrency(e.pendingPayout || 0, '₹')}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <a href={`tel:${st.mobile}`} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                            <PhoneCall className="h-3.5 w-3.5" /> Call
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              setPayoutModal(st);
                              setPayoutAmount(String(e.pendingPayout || 0));
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <BadgeIndianRupee className="h-3.5 w-3.5" /> Pay
                          </button>
                          <button type="button" onClick={() => openEdit(st)} className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Share Login Link on WhatsApp"
                            onClick={() =>
                              setShareStaff({
                                name: st.name,
                                username: st.username,
                                password: '',
                                mobile: st.mobile,
                              })
                            }
                            className="rounded-lg border border-slate-200 p-1.5 text-emerald-600 hover:bg-emerald-50"
                          >
                            <Share2 className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => handleDelete(st)} className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Payouts */}
      {payouts.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Recent Monthly Payouts</h2>
          <div className="space-y-2 text-xs">
            {payouts.slice(0, 10).map((p) => (
              <div key={p._id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2">
                <div>
                  <span className="font-bold text-slate-900">{p.month}</span> • {formatDateTime(p.paidAt)}
                  {p.note && <span className="ml-2 text-slate-500">({p.note})</span>}
                </div>
                <div className="font-extrabold text-emerald-700">{formatCurrency(p.commissionAmount, '₹')}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create/Edit INMY Staff Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl my-8">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editing ? 'Edit INMY Staff' : 'Create INMY Staff'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSaveStaff} className="space-y-3 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required placeholder="Full Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input required placeholder="Mobile *" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="number" min="0" max="100" step="0.5" required placeholder="Commission %" value={form.commissionPercentage} onChange={(e) => setForm({ ...form, commissionPercentage: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required disabled={!!editing} placeholder="Username *" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-100" />
                <input required={!editing} type="text" placeholder={editing ? 'New Password (optional)' : 'Password *'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Staff Photo (Compressed automatically)</label>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-600 hover:bg-slate-50">
                  <Upload className="h-4 w-4" />
                  <span>{photoFile ? photoFile.name : 'Upload Staff Photo'}</span>
                  <input type="file" accept="image/*" className="hidden" onChange={handlePhotoSelect} />
                </label>
                {photoInfo && <p className="mt-1 text-[11px] text-emerald-700">{photoInfo}</p>}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                <div className="text-xs font-bold text-slate-700">Staff Portal Permissions</div>
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={form.permissions.createPartner} onChange={(e) => setForm({ ...form, permissions: { ...form.permissions, createPartner: e.target.checked } })} />
                  <span>Create Partner / Shop Accounts (Package or Percentage)</span>
                </label>
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={form.permissions.managePartner} onChange={(e) => setForm({ ...form, permissions: { ...form.permissions, managePartner: e.target.checked } })} />
                  <span>Manage Own Shops &amp; Solve Issues (No sales/bills access)</span>
                </label>
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={form.permissions.viewEarnings} onChange={(e) => setForm({ ...form, permissions: { ...form.permissions, viewEarnings: e.target.checked } })} />
                  <span>View Monthly Commission Earnings</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-xl bg-orange-600 px-5 py-2 text-xs font-semibold text-white hover:bg-orange-700">
                  {saving ? 'Saving...' : editing ? 'Update Staff' : 'Create Staff'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payout Modal */}
      {payoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">Pay Monthly Commission</h2>
            <p className="text-xs text-slate-500 mt-1">Staff: {payoutModal.name}</p>
            <form onSubmit={handlePayout} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Amount (₹)</label>
                <input type="number" step="0.01" min="0.01" required value={payoutAmount} onChange={(e) => setPayoutAmount(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Note (Optional)</label>
                <input type="text" placeholder="e.g. UPI / Bank Transfer Ref" value={payoutNote} onChange={(e) => setPayoutNote(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPayoutModal(null)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold">Cancel</button>
                <button type="submit" className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white">Confirm Payout</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Send Demo URLs & Credentials Card to Staff */}
      <AdminDemoSenderPanel staffList={staffList} />

      {/* Private Direct Payouts (Admin -> Staff hidden from Manager, Admin -> Manager private) */}
      <PrivatePayoutsPanel role="admin" staffList={staffList} managers={managers} />

      <AdminStaffDetailModal staff={detailStaff} onClose={() => setDetailStaff(null)} />
      <StaffShareModal shareData={shareStaff} onClose={() => setShareStaff(null)} />
    </div>
  );
}
