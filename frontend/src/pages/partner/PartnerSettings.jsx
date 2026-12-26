import { useState } from 'react';
import { apiRequest, resolveMediaUrl } from '../../lib/api';
import { compressImage, formatBytes } from '../../lib/imageCompressor';
import { useAuth } from '../../context/AuthContext';
import StaffPermissionsSection from '../../components/StaffPermissionsSection';
import PartnerSubscriptionSection from '../../components/PartnerSubscriptionSection';
import ProfileLogoUploadCard from '../../components/ProfileLogoUploadCard';

export default function PartnerSettings() {
  const { partner, setPartner } = useAuth();

  const [form, setForm] = useState({
    restaurantName: partner?.restaurantName || '',
    serviceType: partner?.serviceType || '',
    termsAndConditions: partner?.termsAndConditions || '',
    ownerName: partner?.ownerName || '',
    mobile: partner?.mobile || '',
    address: partner?.address || '',
    gstin: partner?.gstin || '',
    currencySymbol: partner?.settings?.currencySymbol || '₹',
    paperWidth: partner?.settings?.paperWidth || '80mm',
    invoicePrefix: partner?.settings?.invoicePrefix || 'INV',
    receiptHeader: partner?.settings?.receiptHeader || '',
    receiptFooter: partner?.settings?.receiptFooter || '',
    whatsappCountryCode: partner?.settings?.whatsappCountryCode || '91',
    taxRate: String(partner?.settings?.taxRate ?? 0),
    currentPassword: '',
    newPassword: '',
  });

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pinForm, setPinForm] = useState({ oldPin: '', newPin: '' });

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const payload = {
        restaurantName: form.restaurantName,
        serviceType: form.serviceType,
        termsAndConditions: form.termsAndConditions,
        ownerName: form.ownerName,
        mobile: form.mobile,
        address: form.address,
        gstin: form.gstin,
        settings: {
          currencySymbol: form.currencySymbol,
          paperWidth: form.paperWidth,
          invoicePrefix: form.invoicePrefix,
          receiptHeader: form.receiptHeader,
          receiptFooter: form.receiptFooter,
          whatsappCountryCode: form.whatsappCountryCode,
          taxRate: Number(form.taxRate || 0),
        },
      };
      if (form.newPassword) {
        payload.currentPassword = form.currentPassword;
        payload.newPassword = form.newPassword;
      }

      const res = await apiRequest('/partner/settings', {
        method: 'PUT',
        role: 'partner',
        body: payload,
      });
      setPartner(res.partner);
      setForm((prev) => ({ ...prev, currentPassword: '', newPassword: '' }));
      setMessage('Settings saved successfully.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500">
          Configure company profile, logo, thermal receipt format, and password
        </p>
      </div>

      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <ProfileLogoUploadCard />

      <form onSubmit={handleSave} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Shop / Company Name</label>
            <input
              type="text"
              required
              value={form.restaurantName}
              onChange={(e) => setForm({ ...form, restaurantName: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Service / Business Type (e.g. Phone Repair)
            </label>
            <input
              type="text"
              value={form.serviceType}
              onChange={(e) => setForm({ ...form, serviceType: e.target.value })}
              placeholder="e.g. Mobile, Laptop & Appliance Repair"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Owner Name</label>
            <input
              type="text"
              required
              value={form.ownerName}
              onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Mobile</label>
            <input
              type="text"
              required
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">GSTIN (Optional)</label>
            <input
              type="text"
              value={form.gstin}
              onChange={(e) => setForm({ ...form, gstin: e.target.value })}
              placeholder="e.g. 29ABCDE1234F1Z5"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Address</label>
            <input
              type="text"
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Company Logo (printed on receipts)
            </label>
            <div className="flex items-center gap-3">
              {partner?.logoUrl && (
                <img src={resolveMediaUrl(partner.logoUrl)} alt="Logo" className="h-12 w-12 rounded-lg border object-contain p-1" />
              )}
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const raw = e.target.files?.[0];
                  if (!raw) return;
                  const compressed = await compressImage(raw, { maxDimension: 400, targetMaxKB: 30 });
                  const fd = new FormData();
                  fd.append('logo', compressed.file);
                  const res = await apiRequest('/partner/settings/logo', {
                    method: 'POST',
                    body: fd,
                    isFormData: true,
                    role: 'partner',
                  });
                  setPartner(res.partner);
                  setMessage(
                    `Company logo uploaded (${formatBytes(compressed.originalSize)} → ${formatBytes(compressed.compressedSize)}).`
                  );
                }}
                className="text-xs text-slate-600"
              />
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Terms & Conditions (Optional)
            </label>
            <input
              type="text"
              value={form.termsAndConditions}
              onChange={(e) => setForm({ ...form, termsAndConditions: e.target.value })}
              placeholder="e.g. 30 days service warranty on replaced parts"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <hr className="border-slate-200" />

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Default Paper Width</label>
            <select
              value={form.paperWidth}
              onChange={(e) => setForm({ ...form, paperWidth: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="80mm">80mm Thermal</option>
              <option value="58mm">58mm Thermal</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Invoice Prefix</label>
            <input
              type="text"
              maxLength={6}
              value={form.invoicePrefix}
              onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Tax Rate (%)</label>
            <input
              type="number"
              min="0"
              max="50"
              step="any"
              value={form.taxRate}
              onChange={(e) => setForm({ ...form, taxRate: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Currency Symbol</label>
            <input
              type="text"
              value={form.currencySymbol}
              onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">WhatsApp Country Code</label>
            <input
              type="text"
              value={form.whatsappCountryCode}
              onChange={(e) => setForm({ ...form, whatsappCountryCode: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Receipt Header</label>
            <input
              type="text"
              value={form.receiptHeader}
              onChange={(e) => setForm({ ...form, receiptHeader: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Receipt Footer</label>
            <input
              type="text"
              value={form.receiptFooter}
              onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <hr className="border-slate-200" />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Current Password (to change)
            </label>
            <input
              type="password"
              value={form.currentPassword}
              onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">New Password</label>
            <input
              type="password"
              value={form.newPassword}
              onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-orange-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setMessage('');
          setError('');
          try {
            await apiRequest('/business-tools/pin', {
              method: 'PUT',
              role: 'partner',
              body: pinForm,
            });
            setPinForm({ oldPin: '', newPin: '' });
            setMessage('Business Tools PIN updated successfully.');
          } catch (err) {
            setError(err.message);
          }
        }}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <h2 className="text-sm font-bold text-slate-900">Business Tools PIN (4 or 6 Digits)</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            required
            placeholder="Old PIN (default: 1234)"
            value={pinForm.oldPin}
            onChange={(e) => setPinForm({ ...pinForm, oldPin: e.target.value.replace(/\D/g, '') })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            required
            placeholder="New 4 or 6 digit PIN"
            value={pinForm.newPin}
            onChange={(e) => setPinForm({ ...pinForm, newPin: e.target.value.replace(/\D/g, '') })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <button type="submit" className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white">
          Update Business Tools PIN
        </button>
      </form>

      <PartnerSubscriptionSection />

      <StaffPermissionsSection />

      <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-5">
        <h2 className="text-sm font-bold text-rose-900">Data Management</h2>
        <p className="mt-1 text-xs text-rose-700">
          Need to remove sample/old items and start fresh? You can clear your inventory products here.
        </p>
        <button
          type="button"
          onClick={async () => {
            if (!window.confirm('Delete ALL inventory products and stock history for your shop?')) return;
            await apiRequest('/partner/inventory/clear', { method: 'DELETE', role: 'partner' });
            setMessage('All inventory products cleared.');
          }}
          className="mt-3 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
        >
          Clear All Inventory Products
        </button>
      </div>
    </div>
  );
}
