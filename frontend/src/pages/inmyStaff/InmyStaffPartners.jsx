import { useEffect, useState } from 'react';
import { CheckCircle2, FileText, MessageCircle, PhoneCall, Plus, Printer, Share2, Wrench, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { shareRegistrationReceiptPdfOnWhatsApp } from '../../lib/invoicePdf';
import { useAuth } from '../../context/AuthContext';
import { BUSINESS_CATALOG_55 } from '../../lib/businessCatalog55';
import PartnerShareModal from '../../components/PartnerShareModal';

const emptyForm = {
  businessType: 'restaurant',
  restaurantName: '',
  ownerName: '',
  mobile: '',
  email: '',
  address: '',
  gstin: '',
  username: '',
  password: '',
  billingMode: 'package',
  packageKey: 'BASIC',
  packagePaid: true,
  commissionPercentage: '0.5',
};

export default function InmyStaffPartners() {
  const { inmyStaff } = useAuth();
  const [partners, setPartners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [percentageOptions, setPercentageOptions] = useState([0.5, 0.8, 1]);
  const [saving, setSaving] = useState(false);

  const [manageShop, setManageShop] = useState(null);
  const [manageForm, setManageForm] = useState({
    restaurantName: '',
    ownerName: '',
    mobile: '',
    accountStatus: 'active',
    newPassword: '',
    billingMode: 'package',
    packageKey: 'BASIC',
    commissionPercentage: '0.5',
  });
  const [issueTitle, setIssueTitle] = useState('');
  const [issueDesc, setIssueDesc] = useState('');
  const [receiptShop, setReceiptShop] = useState(null);
  const [sharePartner, setSharePartner] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const [res, pkgRes] = await Promise.all([
        apiRequest('/inmy-staff/partners', { role: 'inmy_staff' }),
        apiRequest('/subscriptions/packages', { role: 'inmy_staff' }).catch(() => ({})),
      ]);
      setPartners(res.partners || []);
      if (Array.isArray(pkgRes?.percentageOptions) && pkgRes.percentageOptions.length > 0) {
        setPercentageOptions(pkgRes.percentageOptions);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMsg('');
    try {
      await apiRequest('/inmy-staff/partners', {
        method: 'POST',
        role: 'inmy_staff',
        body: {
          ...form,
          commissionPercentage: Number(form.commissionPercentage || 0),
        },
      });
      const created = {
        restaurantName: form.restaurantName,
        ownerName: form.ownerName,
        businessType: form.businessType,
        username: form.username,
        password: form.password,
        mobile: form.mobile,
      };
      setCreateOpen(false);
      setForm(emptyForm);
      setMsg('Partner shop created successfully!');
      setSharePartner(created);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function openManage(p) {
    setManageShop(p);
    const b = p.billingInfo || {};
    setManageForm({
      restaurantName: p.restaurantName,
      ownerName: p.ownerName,
      mobile: p.mobile,
      accountStatus: p.accountStatus || 'active',
      newPassword: '',
      billingMode: b.billingMode || 'package',
      packageKey: b.planKey && ['BASIC', 'PRO', 'PREMIUM'].includes(b.planKey) ? b.planKey : 'BASIC',
      commissionPercentage: String(b.commissionPercentage || 0.5),
    });
    setIssueTitle('');
    setIssueDesc('');
  }

  async function handleUpdateShop(e) {
    e.preventDefault();
    if (!manageShop) return;
    setError('');
    try {
      const res = await apiRequest(`/inmy-staff/partners/${manageShop._id}`, {
        method: 'PUT',
        role: 'inmy_staff',
        body: manageForm,
      });
      setManageShop(res.partner);
      setMsg('Shop details updated.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddIssue(e) {
    e.preventDefault();
    if (!manageShop || !issueTitle.trim()) return;
    const res = await apiRequest(`/inmy-staff/partners/${manageShop._id}/issues`, {
      method: 'POST',
      role: 'inmy_staff',
      body: { title: issueTitle, description: issueDesc },
    });
    setManageShop(res.partner);
    setIssueTitle('');
    setIssueDesc('');
    await load();
  }

  async function handleResolveIssue(issueId) {
    if (!manageShop) return;
    const res = await apiRequest(`/inmy-staff/partners/${manageShop._id}/issues/${issueId}/resolve`, {
      method: 'PATCH',
      role: 'inmy_staff',
    });
    setManageShop(res.partner);
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Registered Shops</h1>
          <p className="text-sm text-slate-500">
            Only shops created by you are shown here. Shop sales and bill amounts are hidden for privacy.
          </p>
        </div>
        {inmyStaff?.permissions?.createPartner && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
          >
            <Plus className="h-4 w-4" /> Create Partner Shop
          </button>
        )}
      </div>

      {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{msg}</div>}
      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Shop / Owner</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Billing Plan</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Open Issues</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">Loading shops...</td></tr>
              ) : partners.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No shops registered yet.</td></tr>
              ) : (
                partners.map((p) => {
                  const openCount = (p.supportIssues || []).filter((i) => i.status === 'OPEN').length;
                  const b = p.billingInfo || {};
                  return (
                    <tr key={p._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{p.restaurantName}</div>
                        <div className="text-xs text-slate-500">{p.ownerName} • @{p.username} • {p.mobile}</div>
                      </td>
                      <td className="px-4 py-3 text-xs capitalize text-slate-700">{p.businessType}</td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-semibold text-slate-800">{b.planName}</div>
                        <div className="text-[11px] text-slate-500">
                          {b.daysLeft ?? 0} days left
                          {Number(b.commissionDue || 0) > 0 && (
                            <span className="ml-1.5 font-bold text-rose-600">• Due: ₹{Number(b.commissionDue).toFixed(2)}</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${p.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                          {p.accountStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        {openCount > 0 ? <span className="text-rose-600">{openCount} Open</span> : <span className="text-emerald-600">All Clear</span>}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={`tel:${p.mobile}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <PhoneCall className="h-3.5 w-3.5" /> Call
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              setSharePartner({
                                restaurantName: p.restaurantName,
                                ownerName: p.ownerName,
                                businessType: p.businessType,
                                username: p.username,
                                password: '',
                                mobile: p.mobile,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                          >
                            <Share2 className="h-3.5 w-3.5" /> Share Login
                          </button>
                          <button
                            type="button"
                            onClick={() => setReceiptShop(p)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <FileText className="h-3.5 w-3.5" /> Receipt
                          </button>
                          {inmyStaff?.permissions?.managePartner && (
                            <button
                              type="button"
                              onClick={() => openManage(p)}
                              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                            >
                              <Wrench className="h-3.5 w-3.5" /> Manage
                            </button>
                          )}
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

      {/* Create Partner Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl my-8">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Register New Partner Shop</h2>
              <button type="button" onClick={() => setCreateOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3 text-sm">
              <select value={form.businessType} onChange={(e) => setForm({ ...form, businessType: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2">
                {BUSINESS_CATALOG_55.map((bt) => (
                  <option key={bt.key} value={bt.key}>{bt.name}</option>
                ))}
              </select>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required placeholder="Shop / Business Name *" value={form.restaurantName} onChange={(e) => setForm({ ...form, restaurantName: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input required placeholder="Owner Name *" value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input required placeholder="Mobile *" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input required type="email" placeholder="Email *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <input required placeholder="Address *" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required placeholder="Login Username *" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input required minLength={6} placeholder="Password (min 6) *" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
              </div>

              <div className="rounded-xl border border-orange-200 bg-orange-50/40 p-3 space-y-2">
                <div className="text-xs font-bold text-slate-800">Billing Model (3 Options)</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button type="button" onClick={() => setForm({ ...form, billingMode: 'package' })} className={`rounded-lg py-2 text-xs font-bold ${form.billingMode === 'package' ? 'bg-orange-600 text-white' : 'bg-white border border-slate-300'}`}>
                    Monthly Package
                  </button>
                  <button type="button" onClick={() => setForm({ ...form, billingMode: 'percentage' })} className={`rounded-lg py-2 text-xs font-bold ${form.billingMode === 'percentage' ? 'bg-orange-600 text-white' : 'bg-white border border-slate-300'}`}>
                    Percentage (%)
                  </button>
                  <button type="button" onClick={() => setForm({ ...form, billingMode: 'per_bill' })} className={`rounded-lg py-2 text-xs font-bold ${form.billingMode === 'per_bill' ? 'bg-orange-600 text-white' : 'bg-white border border-slate-300'}`}>
                    ₹1 Per Bill
                  </button>
                </div>
                {form.billingMode === 'package' ? (
                  <div className="space-y-2">
                    <select value={form.packageKey} onChange={(e) => setForm({ ...form, packageKey: e.target.value })} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs">
                      <option value="BASIC">Basic - ₹999/mo (1,500 bills, 2 staff) - Recommended</option>
                      <option value="PRO">Pro - ₹1,499/mo (2,250 bills, 5 staff)</option>
                      <option value="PREMIUM">Premium - ₹2,499/mo (3,750 bills, 10 staff)</option>
                    </select>
                    <label className="flex items-center gap-2 text-xs">
                      <input type="checkbox" checked={form.packagePaid} onChange={(e) => setForm({ ...form, packagePaid: e.target.checked })} />
                      <span>Payment received (Activate 30 days immediately)</span>
                    </label>
                  </div>
                ) : form.billingMode === 'per_bill' ? (
                  <div className="rounded-lg bg-white border border-indigo-200 p-2.5 text-xs text-slate-700">
                    <strong>₹1 Per Bill</strong> charge accumulated at month-end (+ ₹1,000 Registration &amp; 1 Month Free).
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-700">Select Commission % per Bill</div>
                    <div className="flex flex-wrap gap-2">
                      {percentageOptions.map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setForm({ ...form, commissionPercentage: String(pct) })}
                          className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                            Number(form.commissionPercentage) === pct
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
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-xl bg-orange-600 px-5 py-2 text-xs font-semibold text-white">
                  {saving ? 'Creating...' : 'Create Shop'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Shop & Solve Issues Modal */}
      {manageShop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl my-8 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{manageShop.restaurantName}</h2>
                <p className="text-xs text-slate-500">Update details, reset password, or solve support issues</p>
              </div>
              <button type="button" onClick={() => setManageShop(null)}><X className="h-5 w-5" /></button>
            </div>

            <form onSubmit={handleUpdateShop} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="font-bold text-slate-800">Shop Account &amp; Password Reset</div>
              <div className="grid grid-cols-2 gap-2.5">
                <input value={manageForm.restaurantName} onChange={(e) => setManageForm({ ...manageForm, restaurantName: e.target.value })} placeholder="Shop Name" className="rounded-lg border border-slate-300 bg-white px-3 py-2" />
                <input value={manageForm.mobile} onChange={(e) => setManageForm({ ...manageForm, mobile: e.target.value })} placeholder="Mobile" className="rounded-lg border border-slate-300 bg-white px-3 py-2" />
                <select value={manageForm.accountStatus} onChange={(e) => setManageForm({ ...manageForm, accountStatus: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2">
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="suspended">Suspended</option>
                </select>
                <input type="text" placeholder="Reset Password (min 6 chars)" value={manageForm.newPassword} onChange={(e) => setManageForm({ ...manageForm, newPassword: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2" />
              </div>
              <div className="pt-2 border-t border-slate-200 space-y-2">
                <div className="font-bold text-slate-700">Switch Billing Mode</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={manageForm.billingMode}
                    onChange={(e) => setManageForm({ ...manageForm, billingMode: e.target.value })}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                  >
                    <option value="package">Monthly Package</option>
                    <option value="percentage">Percentage (%)</option>
                    <option value="per_bill">₹1 Per Bill</option>
                  </select>
                  {manageForm.billingMode === 'package' && (
                    <select
                      value={manageForm.packageKey}
                      onChange={(e) => setManageForm({ ...manageForm, packageKey: e.target.value })}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 sm:col-span-2"
                    >
                      <option value="BASIC">Basic ₹999</option>
                      <option value="PRO">Pro ₹1,499</option>
                      <option value="PREMIUM">Premium ₹2,499</option>
                    </select>
                  )}
                  {manageForm.billingMode === 'percentage' && (
                    <select
                      value={manageForm.commissionPercentage}
                      onChange={(e) => setManageForm({ ...manageForm, commissionPercentage: e.target.value })}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 sm:col-span-2"
                    >
                      {percentageOptions.map((pct) => (
                        <option key={pct} value={pct}>{pct}% per bill</option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
              <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white">Save Changes</button>
            </form>

            <div className="space-y-3">
              <div className="text-xs font-bold text-slate-800">Support Issues Log</div>
              <form onSubmit={handleAddIssue} className="flex gap-2">
                <input required placeholder="Issue title (e.g. Printer setup, Login help)" value={issueTitle} onChange={(e) => setIssueTitle(e.target.value)} className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                <button type="submit" className="rounded-lg bg-orange-600 px-3 py-2 text-xs font-semibold text-white">Log Issue</button>
              </form>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {(manageShop.supportIssues || []).length === 0 ? (
                  <div className="text-xs text-slate-500">No issues logged for this shop.</div>
                ) : (
                  manageShop.supportIssues.map((iss) => (
                    <div key={iss._id} className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 text-xs">
                      <div>
                        <div className="font-semibold text-slate-900">{iss.title}</div>
                        <div className="text-[11px] text-slate-500">
                          {iss.status === 'RESOLVED' ? `Resolved by ${iss.resolvedByStaffName}` : 'Open Issue'}
                        </div>
                      </div>
                      {iss.status === 'OPEN' ? (
                        <button type="button" onClick={() => handleResolveIssue(iss._id)} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white">
                          <CheckCircle2 className="h-3 w-3" /> Mark Solved
                        </button>
                      ) : (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-700">Solved</span>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {receiptShop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Registration Receipt</h2>
              <button type="button" onClick={() => setReceiptShop(null)}><X className="h-5 w-5" /></button>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
              <div className="flex justify-between font-bold text-slate-900 text-sm">
                <span>INMY Business POS</span>
                <span>{receiptShop.billingInfo?.registrationReceiptNumber || 'REG-001'}</span>
              </div>
              <hr className="border-slate-200" />
              <div className="flex justify-between"><span className="text-slate-500">Shop Name:</span><span className="font-semibold">{receiptShop.restaurantName}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Owner:</span><span className="font-semibold">{receiptShop.ownerName}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Mobile:</span><span>{receiptShop.mobile}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Username:</span><span>@{receiptShop.username}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Plan:</span><span>{receiptShop.billingInfo?.planName}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">First Month:</span><span className="font-bold text-emerald-700">1 Month FREE (30 Days)</span></div>
              <hr className="border-slate-200" />
              <div className="flex justify-between text-sm font-extrabold text-slate-900">
                <span>Registration Fee Paid:</span>
                <span>₹{Number(receiptShop.billingInfo?.registrationFee || 1000).toFixed(2)}</span>
              </div>
              <div className="text-[11px] text-slate-500">Registered by: {inmyStaff?.name} ({inmyStaff?.mobile})</div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white"
              >
                <Printer className="h-4 w-4" /> Print / Save PDF
              </button>
              <button
                type="button"
                onClick={() => shareRegistrationReceiptPdfOnWhatsApp(receiptShop, inmyStaff)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" /> Send PDF + Details on WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}
      <PartnerShareModal shareData={sharePartner} onClose={() => setSharePartner(null)} />
    </div>
  );
}
