import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Eye,
  KeyRound,
  Pencil,
  Plus,
  Search,
  Share2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatCurrency } from '../../lib/exportUtils';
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
  businessToolsPin: '1234',
  accountStatus: 'active',
  fssaiNumber: '',
  foodRegistrationDetails: '',
  pharmacyLicenseNumber: '',
  registeredPharmacistName: '',
  pharmacistRegistrationNumber: '',
  licenseValidUntil: '',
  businessRegistrationDetails: '',
  billingMode: 'package',
  packageKey: 'BASIC',
  packagePaid: true,
  commissionPercentage: '0.5',
};

export default function AdminPartners() {
  const [partners, setPartners] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [percentageOptions, setPercentageOptions] = useState([0.5, 0.8, 1]);
  const [saving, setSaving] = useState(false);

  const [resetModal, setResetModal] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [sharePartner, setSharePartner] = useState(null);

  async function loadPartners() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (typeFilter !== 'all') params.set('businessType', typeFilter);
      const res = await apiRequest(`/admin/partners?${params.toString()}`, { role: 'admin' });
      setPartners(res.partners || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPartners();
    apiRequest('/subscriptions/packages', { role: 'admin' })
      .then((res) => {
        if (Array.isArray(res.percentageOptions) && res.percentageOptions.length > 0) {
          setPercentageOptions(res.percentageOptions);
        }
      })
      .catch(() => {});
  }, [statusFilter, typeFilter]);

  function generateCredentials() {
    const slug = (form.restaurantName || 'partner')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 10);
    const rand = Math.floor(100 + Math.random() * 900);
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#';
    let pass = '';
    for (let i = 0; i < 10; i++) {
      pass += chars[Math.floor(Math.random() * chars.length)];
    }
    const randPin = String(Math.floor(1000 + Math.random() * 9000));
    setForm((prev) => ({
      ...prev,
      username: prev.username || `${slug || 'partner'}${rand}`,
      password: pass,
      businessToolsPin: randPin,
    }));
  }

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  }

  function openEdit(partner) {
    setEditing(partner);
    setForm({
      businessType: partner.businessType || 'restaurant',
      restaurantName: partner.restaurantName,
      ownerName: partner.ownerName,
      mobile: partner.mobile,
      email: partner.email,
      address: partner.address,
      gstin: partner.gstin || '',
      username: partner.username,
      password: '',
      accountStatus: partner.accountStatus || (partner.isActive ? 'active' : 'inactive'),
      fssaiNumber: partner.restaurantDetails?.fssaiNumber || '',
      foodRegistrationDetails: partner.restaurantDetails?.foodRegistrationDetails || '',
      pharmacyLicenseNumber: partner.medicalDetails?.pharmacyLicenseNumber || '',
      registeredPharmacistName: partner.medicalDetails?.registeredPharmacistName || '',
      pharmacistRegistrationNumber: partner.medicalDetails?.pharmacistRegistrationNumber || '',
      licenseValidUntil: partner.medicalDetails?.licenseValidUntil
        ? String(partner.medicalDetails.licenseValidUntil).slice(0, 10)
        : '',
      businessRegistrationDetails: partner.medicalDetails?.businessRegistrationDetails || '',
    });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        businessType: form.businessType,
        restaurantName: form.restaurantName,
        ownerName: form.ownerName,
        mobile: form.mobile,
        email: form.email,
        address: form.address,
        gstin: form.gstin,
        username: form.username,
        accountStatus: form.accountStatus,
        restaurantDetails:
          form.businessType === 'restaurant'
            ? {
                fssaiNumber: form.fssaiNumber,
                foodRegistrationDetails: form.foodRegistrationDetails,
              }
            : undefined,
        medicalDetails:
          form.businessType === 'medical'
            ? {
                pharmacyLicenseNumber: form.pharmacyLicenseNumber,
                registeredPharmacistName: form.registeredPharmacistName,
                pharmacistRegistrationNumber: form.pharmacistRegistrationNumber,
                licenseValidUntil: form.licenseValidUntil || null,
                businessRegistrationDetails: form.businessRegistrationDetails,
              }
            : undefined,
      };

      if (editing) {
        await apiRequest(`/admin/partners/${editing._id}`, {
          method: 'PUT',
          role: 'admin',
          body: payload,
        });
      } else {
        await apiRequest('/admin/partners', {
          method: 'POST',
          role: 'admin',
          body: {
            ...payload,
            password: form.password,
            businessToolsPin: form.businessToolsPin,
            billingMode: form.billingMode,
            packageKey: form.packageKey,
            packagePaid: form.packagePaid,
            commissionPercentage: Number(form.commissionPercentage || 0),
          },
        });
        setSharePartner({
          restaurantName: form.restaurantName,
          ownerName: form.ownerName,
          businessType: form.businessType,
          username: form.username,
          password: form.password,
          mobile: form.mobile,
        });
      }
      setModalOpen(false);
      await loadPartners();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(partner, nextStatus) {
    try {
      await apiRequest(`/admin/partners/${partner._id}/status`, {
        method: 'PATCH',
        role: 'admin',
        body: { accountStatus: nextStatus },
      });
      await loadPartners();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    if (!resetModal) return;
    try {
      await apiRequest(`/admin/partners/${resetModal._id}/reset-password`, {
        method: 'PATCH',
        role: 'admin',
        body: { newPassword },
      });
      setResetModal(null);
      setNewPassword('');
      alert('Partner password updated successfully.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(partner) {
    if (!window.confirm(`Delete "${partner.restaurantName}" and all its associated records?`)) return;
    try {
      await apiRequest(`/admin/partners/${partner._id}`, { method: 'DELETE', role: 'admin' });
      await loadPartners();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Partner Management</h1>
          <p className="text-sm text-slate-500">
            Create Restaurant or Medical Store partners with automatic dashboard & module assignment
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
        >
          <Plus className="h-4 w-4" />
          Create Partner
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadPartners();
        }}
        className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
      >
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search business, owner, username, GSTIN..."
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="all">All Categories</option>
          <option value="restaurant">Restaurant</option>
          <option value="medical">Medical Store</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="suspended">Suspended</option>
        </select>
        <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
          Search
        </button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Business</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Owner & Contact</th>
                <th className="px-4 py-3">Bills / Sales</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">Loading partners...</td>
                </tr>
              ) : partners.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">No partners found.</td>
                </tr>
              ) : (
                partners.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{p.restaurantName}</div>
                      <div className="text-xs text-slate-500">@{p.username} {p.gstin ? `• GSTIN: ${p.gstin}` : ''}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          p.businessType === 'medical'
                            ? 'bg-teal-100 text-teal-800'
                            : 'bg-orange-100 text-orange-800'
                        }`}
                      >
                        {p.businessType === 'medical' ? 'Medical Store' : 'Restaurant'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{p.ownerName}</div>
                      <div className="text-xs text-slate-500">{p.mobile} • {p.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{formatCurrency(p.totalSales)}</div>
                      <div className="text-xs text-slate-500">{p.totalBills} bills</div>
                      {p.subscriptionState && (
                        <div className="mt-1 text-[11px] font-semibold text-indigo-700">
                          {p.subscriptionState.planName} • {p.subscriptionState.daysLeft ?? 0}d left
                          {Number(p.subscriptionState.commissionDue || 0) > 0 && (
                            <span className="ml-1 text-rose-600">• Due ₹{Number(p.subscriptionState.commissionDue).toFixed(2)}</span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={p.accountStatus || (p.isActive ? 'active' : 'inactive')}
                        onChange={(e) => handleStatusChange(p, e.target.value)}
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          p.accountStatus === 'active'
                            ? 'bg-emerald-100 text-emerald-700'
                            : p.accountStatus === 'suspended'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                        <option value="suspended">Suspended</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          to={`/admin/partners/${p._id}`}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="Inspect Partner"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          title="Share Login Link on WhatsApp"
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
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
                        >
                          <Share2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetModal(p);
                            setNewPassword('');
                          }}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-700"
                        >
                          <KeyRound className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editing ? 'Edit Partner Account' : 'Create Business Partner'}
              </h2>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Business Type *</label>
                  <select
                    disabled={!!editing}
                    value={form.businessType}
                    onChange={(e) => setForm({ ...form, businessType: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
                  >
                    <option value="restaurant">Restaurant Billing System</option>
                    <option value="medical">Medical Store Billing System</option>
                    <option value="retail">Retail Shop Billing System</option>
                    <option value="grocery">Groceries Selling Billing System</option>
                    <option value="bakery">Bakery & Cafe Billing System</option>
                    <option value="electronics">Electronics & Hardware Billing System</option>
                    <option value="salon">Salon & Services Billing System</option>
                    <option value="services">Custom Services & Repair Billing System</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Account Status</label>
                  <select
                    value={form.accountStatus}
                    onChange={(e) => setForm({ ...form, accountStatus: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Business Name *</label>
                  <input
                    type="text"
                    required
                    value={form.restaurantName}
                    onChange={(e) => setForm({ ...form, restaurantName: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Owner Name *</label>
                  <input
                    type="text"
                    required
                    value={form.ownerName}
                    onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Contact Number *</label>
                  <input
                    type="text"
                    required
                    value={form.mobile}
                    onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Email *</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">GSTIN</label>
                  <input
                    type="text"
                    value={form.gstin}
                    onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Business Address *</label>
                <input
                  type="text"
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {form.businessType === 'medical' ? (
                <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3.5 space-y-3">
                  <div className="text-xs font-bold text-teal-900">
                    Pharmacy &amp; License Details <span className="font-normal text-teal-700">(Optional)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder="Pharmacy License Number (Optional)"
                      value={form.pharmacyLicenseNumber}
                      onChange={(e) => setForm({ ...form, pharmacyLicenseNumber: e.target.value })}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Registered Pharmacist Name (Optional)"
                      value={form.registeredPharmacistName}
                      onChange={(e) => setForm({ ...form, registeredPharmacistName: e.target.value })}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Pharmacist Reg. Number (Optional)"
                      value={form.pharmacistRegistrationNumber}
                      onChange={(e) => setForm({ ...form, pharmacistRegistrationNumber: e.target.value })}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="date"
                      value={form.licenseValidUntil}
                      onChange={(e) => setForm({ ...form, licenseValidUntil: e.target.value })}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-orange-200 bg-orange-50/50 p-3.5 space-y-3">
                  <div className="text-xs font-bold text-orange-900">
                    {form.businessType === 'restaurant' ? 'Restaurant Registration Details' : 'Registration Details'}{' '}
                    <span className="font-normal text-orange-700">(Optional)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder={form.businessType === 'restaurant' ? 'FSSAI License Number (Optional)' : 'License / Reg. Number (Optional)'}
                      value={form.fssaiNumber}
                      onChange={(e) => setForm({ ...form, fssaiNumber: e.target.value })}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      placeholder={form.businessType === 'restaurant' ? 'Food Business Registration Details (Optional)' : 'Business Registration Details (Optional)'}
                      value={form.foodRegistrationDetails}
                      onChange={(e) => setForm({ ...form, foodRegistrationDetails: e.target.value })}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}

              {!editing && (
                <div className="rounded-xl border border-orange-200 bg-orange-50/40 p-3.5 space-y-3">
                  <div className="text-xs font-bold text-slate-800">
                    Billing Model (Package vs Percentage vs ₹1 Per Bill) *
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, billingMode: 'package' })}
                      className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                        form.billingMode === 'package'
                          ? 'border-orange-600 bg-orange-600 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div>Monthly Package</div>
                      <div className={`text-[10px] ${form.billingMode === 'package' ? 'text-orange-100' : 'text-slate-500'}`}>
                        30 days (₹999/₹1,499/₹2,499)
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, billingMode: 'percentage' })}
                      className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                        form.billingMode === 'percentage'
                          ? 'border-orange-600 bg-orange-600 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div>Percentage Per Order</div>
                      <div className={`text-[10px] ${form.billingMode === 'percentage' ? 'text-orange-100' : 'text-slate-500'}`}>
                        0.5% / 0.8% / 1% per bill
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, billingMode: 'per_bill' })}
                      className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                        form.billingMode === 'per_bill'
                          ? 'border-orange-600 bg-orange-600 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div>₹1 Per Bill</div>
                      <div className={`text-[10px] ${form.billingMode === 'per_bill' ? 'text-orange-100' : 'text-slate-500'}`}>
                        ₹1 charge per bill, month-end
                      </div>
                    </button>
                  </div>

                  {form.billingMode === 'package' ? (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {[
                          { key: 'BASIC', name: 'Basic', price: '₹999', bills: '1,500 bills', staff: '2 staff', rec: true },
                          { key: 'PRO', name: 'Pro', price: '₹1,499', bills: '2,250 bills', staff: '5 staff', rec: false },
                          { key: 'PREMIUM', name: 'Premium', price: '₹2,499', bills: '3,750 bills', staff: '10 staff', rec: false },
                        ].map((p) => (
                          <button
                            key={p.key}
                            type="button"
                            onClick={() => setForm({ ...form, packageKey: p.key })}
                            className={`relative rounded-xl border p-2.5 text-left transition ${
                              form.packageKey === p.key
                                ? 'border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600'
                                : 'border-slate-200 bg-white hover:bg-slate-50'
                            }`}
                          >
                            {p.rec && (
                              <span className="mb-1 inline-block rounded bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                                Recommended
                              </span>
                            )}
                            <div className="text-xs font-bold text-slate-900">{p.name}</div>
                            <div className="text-sm font-extrabold text-slate-900">{p.price}/mo</div>
                            <div className="text-[10px] text-slate-500">{p.bills} • {p.staff}</div>
                          </button>
                        ))}
                      </div>
                      <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.packagePaid}
                          onChange={(e) => setForm({ ...form, packagePaid: e.target.checked })}
                          className="rounded border-slate-300"
                        />
                        <span>Payment received (Activate 30-day validity immediately; uncheck to require payment on login)</span>
                      </label>
                    </div>
                  ) : form.billingMode === 'per_bill' ? (
                    <div className="rounded-xl border border-indigo-200 bg-white p-3 text-xs text-slate-700">
                      Partner will be charged <strong>₹1 per bill</strong>, accumulated and settled at month-end.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-slate-700">
                        Select Commission Percentage per Bill (%) *
                      </label>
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
                            {pct}%
                          </button>
                        ))}
                      </div>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        required
                        placeholder="Or enter custom %"
                        value={form.commissionPercentage}
                        onChange={(e) => setForm({ ...form, commissionPercentage: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                      <p className="text-[11px] text-slate-500">
                        Partner starts with ₹0 upfront. Commission accumulates on every bill and must be paid at month-end.
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">Login Credentials</span>
                  {!editing && (
                    <button
                      type="button"
                      onClick={generateCredentials}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:underline"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Generate Credentials
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Username *"
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                  {!editing && (
                    <>
                      <input
                        type="text"
                        required
                        minLength={6}
                        placeholder="Password *"
                        value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="Business Tools PIN (4 or 6 digits)"
                        value={form.businessToolsPin}
                        onChange={(e) =>
                          setForm({ ...form, businessToolsPin: e.target.value.replace(/\D/g, '') })
                        }
                        className="col-span-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-orange-600 px-5 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editing ? 'Update Partner' : 'Create Partner'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {resetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">
              Reset Password: {resetModal.restaurantName}
            </h3>
            <form onSubmit={handleResetPassword} className="mt-4 space-y-3">
              <input
                type="text"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 6 chars)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setResetModal(null)} className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold">
                  Cancel
                </button>
                <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white">
                  Reset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <PartnerShareModal shareData={sharePartner} onClose={() => setSharePartner(null)} />
    </div>
  );
}
