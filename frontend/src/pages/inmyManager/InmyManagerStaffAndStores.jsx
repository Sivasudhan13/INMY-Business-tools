import { useEffect, useState } from 'react';
import { CheckCircle2, PhoneCall, Plus, Share2, UserCheck, X } from 'lucide-react';
import { apiRequest, resolveMediaUrl } from '../../lib/api';
import { BUSINESS_CATALOG_55 } from '../../lib/businessCatalog55';
import { formatCurrency } from '../../lib/exportUtils';
import PartnerShareModal from '../../components/PartnerShareModal';
import StaffShareModal from '../../components/StaffShareModal';

export default function InmyManagerStaffAndStores() {
  const [staffList, setStaffList] = useState([]);
  const [stores, setStores] = useState([]);
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ name: '', mobile: '', email: '', username: '', password: '', commissionPercentage: '10' });
  const [storeOpen, setStoreOpen] = useState(false);
  const [storeForm, setStoreForm] = useState({
    businessType: 'restaurant',
    restaurantName: '',
    ownerName: '',
    mobile: '',
    email: '',
    address: '',
    username: '',
    password: '',
    billingMode: 'package',
    packageKey: 'BASIC',
    commissionPercentage: '0.5',
    assignedStaffId: '',
  });
  const [percentageOptions, setPercentageOptions] = useState([0.5, 0.8, 1]);
  const [msg, setMsg] = useState('');
  const [sharePartner, setSharePartner] = useState(null);
  const [shareStaff, setShareStaff] = useState(null);

  async function load(staffId = selectedStaffId) {
    const [stRes, shRes, pkgRes] = await Promise.all([
      apiRequest('/inmy-manager/staff', { role: 'inmy_manager' }),
      apiRequest(`/inmy-manager/stores${staffId ? `?staffId=${staffId}` : ''}`, { role: 'inmy_manager' }),
      apiRequest('/subscriptions/packages', { role: 'inmy_manager' }).catch(() => ({})),
    ]);
    setStaffList(stRes.staff || []);
    setStores(shRes.stores || []);
    if (Array.isArray(pkgRes?.percentageOptions) && pkgRes.percentageOptions.length > 0) {
      setPercentageOptions(pkgRes.percentageOptions);
    }
  }

  useEffect(() => {
    load('');
  }, []);

  async function handleSelectStaff(id) {
    const next = selectedStaffId === id ? '' : id;
    setSelectedStaffId(next);
    await load(next);
  }

  async function handleCreateStaff(e) {
    e.preventDefault();
    await apiRequest('/inmy-manager/staff', {
      method: 'POST',
      role: 'inmy_manager',
      body: form,
    });
    const createdStaff = {
      name: form.name,
      username: form.username,
      password: form.password,
      mobile: form.mobile,
    };
    setCreateOpen(false);
    setForm({ name: '', mobile: '', email: '', username: '', password: '', commissionPercentage: '10' });
    setMsg('New INMY Staff created under your team!');
    setShareStaff(createdStaff);
    await load();
  }

  async function handleCreateStore(e) {
    e.preventDefault();
    await apiRequest('/inmy-manager/stores', {
      method: 'POST',
      role: 'inmy_manager',
      body: {
        ...storeForm,
        commissionPercentage: Number(storeForm.commissionPercentage || 0),
        assignedStaffId: storeForm.assignedStaffId || null,
      },
    });
    const created = {
      restaurantName: storeForm.restaurantName,
      ownerName: storeForm.ownerName,
      businessType: storeForm.businessType,
      username: storeForm.username,
      password: storeForm.password,
      mobile: storeForm.mobile,
    };
    setStoreOpen(false);
    setMsg('New Partner Store created!');
    setSharePartner(created);
    await load();
  }

  async function handleResolveIssue(storeId, issueId) {
    await apiRequest(`/inmy-manager/stores/${storeId}/issues/${issueId}/resolve`, {
      method: 'PATCH',
      role: 'inmy_manager',
    });
    setMsg('Support issue marked resolved by Manager.');
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">INMY Staff &amp; Stores Management</h1>
          <p className="text-sm text-slate-500">Click any INMY Staff to filter their stores, call staff/stores, or resolve escalated issues</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setStoreOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
          >
            <Plus className="h-4 w-4" /> Create Store
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-700"
          >
            <Plus className="h-4 w-4" /> Add INMY Staff
          </button>
        </div>
      </div>

      {msg && <div className="rounded-xl bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700">{msg}</div>}

      {/* Staff Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {staffList.map((st) => {
          const active = selectedStaffId === st._id;
          return (
            <div
              key={st._id}
              onClick={() => handleSelectStaff(st._id)}
              className={`cursor-pointer rounded-2xl border p-4 transition ${
                active ? 'border-violet-600 bg-violet-50/40 ring-1 ring-violet-600' : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex flex-col items-center">
                    {st.photoUrl ? (
                      <img src={resolveMediaUrl(st.photoUrl)} alt={st.name} className="h-11 w-11 rounded-full object-cover border border-violet-300" />
                    ) : (
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-violet-100 text-violet-700">
                        <UserCheck className="h-5 w-5" />
                      </div>
                    )}
                    <span className="mt-1 rounded-full border border-violet-300 bg-violet-100 px-2 py-0.5 text-[9px] font-bold text-violet-800 shadow-[0_3px_10px_rgba(167,139,250,0.5)]">
                      INMY Staff
                    </span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm">{st.name}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${st.attendanceStatus === 'PRESENT' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                        {st.attendanceStatus || 'ABSENT'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">{st.shopsCount} stores • {formatCurrency(st.commissionEarned, '₹')} earned</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShareStaff({
                        name: st.name,
                        username: st.username,
                        password: '',
                        mobile: st.mobile,
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white"
                  >
                    <Share2 className="h-3.5 w-3.5" /> Share
                  </button>
                  <a
                    href={`tel:${st.mobile}`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white"
                  >
                    <PhoneCall className="h-3.5 w-3.5" /> Call
                  </a>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Stores Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3 text-sm font-bold text-slate-900">
          {selectedStaffId ? 'Filtered Stores for Selected Staff' : 'All Stores Under Your Staff'} ({stores.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Store / Owner</th>
                <th className="px-4 py-3">Responsible Staff</th>
                <th className="px-4 py-3">Sales &amp; Bills</th>
                <th className="px-4 py-3">Support Issues</th>
                <th className="px-4 py-3 text-right">Call</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stores.map((s) => (
                <tr key={s._id}>
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900">{s.restaurantName}</div>
                    <div className="text-slate-500">{s.ownerName} • {s.mobile}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-800">{s.responsibleStaff?.name || '-'}</div>
                    <div className="text-slate-500">{s.responsibleStaff?.mobile || ''}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900">{formatCurrency(s.totalSales, '₹')}</div>
                    <div className="text-slate-500">{s.totalBills} bills</div>
                    {s.subscriptionState && (
                      <div className="text-[11px] font-semibold text-indigo-700 mt-0.5">
                        {s.subscriptionState.planName} • {s.subscriptionState.daysLeft ?? 0}d left
                        {Number(s.subscriptionState.commissionDue || 0) > 0 && (
                          <span className="ml-1 text-rose-600">• Due ₹{Number(s.subscriptionState.commissionDue).toFixed(2)}</span>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 space-y-1">
                    {(s.supportIssues || []).filter((i) => i.status === 'OPEN').map((iss) => (
                      <div key={iss._id} className="flex items-center gap-2">
                        <span className="text-rose-600 font-semibold">{iss.title}</span>
                        <button
                          type="button"
                          onClick={() => handleResolveIssue(s._id, iss._id)}
                          className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Resolve
                        </button>
                      </div>
                    ))}
                    {(s.supportIssues || []).filter((i) => i.status === 'OPEN').length === 0 && (
                      <span className="text-emerald-600 font-semibold">No Open Issues</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setSharePartner({
                            restaurantName: s.restaurantName,
                            ownerName: s.ownerName,
                            businessType: s.businessType,
                            username: s.username,
                            password: '',
                            mobile: s.mobile,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 font-semibold text-white hover:bg-emerald-700"
                      >
                        <Share2 className="h-3 w-3" /> Share
                      </button>
                      <a href={`tel:${s.mobile}`} className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 font-semibold text-white">
                        <PhoneCall className="h-3 w-3" /> Store
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Add INMY Staff</h2>
              <button type="button" onClick={() => setCreateOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleCreateStaff} className="space-y-3 text-sm">
              <input required placeholder="Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input required placeholder="Mobile *" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input required placeholder="Username *" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input required placeholder="Password *" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <button type="submit" className="w-full rounded-xl bg-violet-600 py-2.5 font-bold text-white">Create Staff</button>
            </form>
          </div>
        </div>
      )}
      {storeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl my-8">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Create Partner Store (Manager)</h2>
              <button type="button" onClick={() => setStoreOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleCreateStore} className="space-y-3 text-sm">
              <select value={storeForm.businessType} onChange={(e) => setStoreForm({ ...storeForm, businessType: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2">
                {BUSINESS_CATALOG_55.map((b) => (
                  <option key={b.key} value={b.key}>{b.name}</option>
                ))}
              </select>
              <select value={storeForm.assignedStaffId} onChange={(e) => setStoreForm({ ...storeForm, assignedStaffId: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2">
                <option value="">Assign to INMY Staff (Optional)</option>
                {staffList.map((st) => (
                  <option key={st._id} value={st._id}>{st.name}</option>
                ))}
              </select>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required placeholder="Shop Name *" value={storeForm.restaurantName} onChange={(e) => setStoreForm({ ...storeForm, restaurantName: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input required placeholder="Owner Name *" value={storeForm.ownerName} onChange={(e) => setStoreForm({ ...storeForm, ownerName: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input required placeholder="Mobile *" value={storeForm.mobile} onChange={(e) => setStoreForm({ ...storeForm, mobile: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input required type="email" placeholder="Email *" value={storeForm.email} onChange={(e) => setStoreForm({ ...storeForm, email: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <input required placeholder="Address *" value={storeForm.address} onChange={(e) => setStoreForm({ ...storeForm, address: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required placeholder="Username *" value={storeForm.username} onChange={(e) => setStoreForm({ ...storeForm, username: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input required minLength={6} placeholder="Password (min 6) *" value={storeForm.password} onChange={(e) => setStoreForm({ ...storeForm, password: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button type="button" onClick={() => setStoreForm({ ...storeForm, billingMode: 'package' })} className={`rounded-lg py-2 text-xs font-bold ${storeForm.billingMode === 'package' ? 'bg-orange-600 text-white' : 'border border-slate-300'}`}>Package</button>
                <button type="button" onClick={() => setStoreForm({ ...storeForm, billingMode: 'percentage' })} className={`rounded-lg py-2 text-xs font-bold ${storeForm.billingMode === 'percentage' ? 'bg-orange-600 text-white' : 'border border-slate-300'}`}>Percentage</button>
                <button type="button" onClick={() => setStoreForm({ ...storeForm, billingMode: 'per_bill' })} className={`rounded-lg py-2 text-xs font-bold ${storeForm.billingMode === 'per_bill' ? 'bg-orange-600 text-white' : 'border border-slate-300'}`}>₹1 Per Bill</button>
              </div>
              {storeForm.billingMode === 'package' ? (
                <select value={storeForm.packageKey} onChange={(e) => setStoreForm({ ...storeForm, packageKey: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs">
                  <option value="BASIC">Basic ₹999 (1 Month Free)</option>
                  <option value="PRO">Pro ₹1,499 (1 Month Free)</option>
                  <option value="PREMIUM">Premium ₹2,499 (1 Month Free)</option>
                </select>
              ) : storeForm.billingMode === 'per_bill' ? (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-2.5 text-xs text-slate-700">
                  <strong>₹1 Per Bill</strong> charge accumulated at month-end (+ ₹1,000 Reg &amp; 1 Month Free).
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-700">Select Commission % per Bill</div>
                  <div className="flex flex-wrap gap-2">
                    {percentageOptions.map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setStoreForm({ ...storeForm, commissionPercentage: String(pct) })}
                        className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                          Number(storeForm.commissionPercentage) === pct
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        {pct}% per bill
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <button type="submit" className="w-full rounded-xl bg-orange-600 py-2.5 font-bold text-white">Create Store</button>
            </form>
          </div>
        </div>
      )}
      <PartnerShareModal shareData={sharePartner} onClose={() => setSharePartner(null)} />
      <StaffShareModal shareData={shareStaff} onClose={() => setShareStaff(null)} />
    </div>
  );
}
