import { useState } from 'react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import ProfileLogoUploadCard from '../../components/ProfileLogoUploadCard';

export default function MedicalSettings() {
  const { partner, setPartner } = useAuth();
  const [form, setForm] = useState({
    restaurantName: partner?.restaurantName || '',
    ownerName: partner?.ownerName || '',
    mobile: partner?.mobile || '',
    address: partner?.address || '',
    gstin: partner?.gstin || '',
    pharmacyLicenseNumber: partner?.medicalDetails?.pharmacyLicenseNumber || '',
    registeredPharmacistName: partner?.medicalDetails?.registeredPharmacistName || '',
    pharmacistRegistrationNumber: partner?.medicalDetails?.pharmacistRegistrationNumber || '',
    paperWidth: partner?.settings?.paperWidth || '80mm',
    invoicePrefix: partner?.settings?.invoicePrefix || 'MED',
    receiptFooter: partner?.settings?.receiptFooter || '',
  });
  const [msg, setMsg] = useState('');
  const [pinErr, setPinErr] = useState('');
  const [pinForm, setPinForm] = useState({ oldPin: '', newPin: '' });

  async function handleSave(e) {
    e.preventDefault();
    setMsg('');
    const res = await apiRequest('/medical/settings', {
      method: 'PUT',
      role: 'partner',
      body: {
        restaurantName: form.restaurantName,
        ownerName: form.ownerName,
        mobile: form.mobile,
        address: form.address,
        gstin: form.gstin,
        medicalDetails: {
          pharmacyLicenseNumber: form.pharmacyLicenseNumber,
          registeredPharmacistName: form.registeredPharmacistName,
          pharmacistRegistrationNumber: form.pharmacistRegistrationNumber,
        },
        settings: {
          paperWidth: form.paperWidth,
          invoicePrefix: form.invoicePrefix,
          receiptFooter: form.receiptFooter,
        },
      },
    });
    setPartner(res.partner);
    setMsg('Pharmacy settings updated.');
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Pharmacy Settings</h1>
        <p className="text-sm text-slate-500">Manage pharmacy profile, Drug License, GSTIN, and printer format</p>
      </div>

      {msg && <div className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{msg}</div>}

      <ProfileLogoUploadCard />

      <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-sm">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Pharmacy Name</label>
            <input required value={form.restaurantName} onChange={(e) => setForm({ ...form, restaurantName: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Owner Name</label>
            <input required value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Mobile</label>
            <input required value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">GSTIN</label>
            <input value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">Address</label>
            <input required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Drug License Number</label>
            <input value={form.pharmacyLicenseNumber} onChange={(e) => setForm({ ...form, pharmacyLicenseNumber: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Registered Pharmacist</label>
            <input value={form.registeredPharmacistName} onChange={(e) => setForm({ ...form, registeredPharmacistName: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Default Print Format</label>
            <select value={form.paperWidth} onChange={(e) => setForm({ ...form, paperWidth: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2">
              <option value="80mm">80mm Thermal</option>
              <option value="58mm">58mm Thermal</option>
              <option value="A4">A4 Invoice</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Invoice Prefix</label>
            <input value={form.invoicePrefix} onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
          </div>
        </div>
        <button type="submit" className="rounded-xl bg-teal-600 px-6 py-2.5 font-semibold text-white">
          Save Settings
        </button>
      </form>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setMsg('');
          setPinErr('');
          try {
            await apiRequest('/business-tools/pin', {
              method: 'PUT',
              role: 'partner',
              body: pinForm,
            });
            setPinForm({ oldPin: '', newPin: '' });
            setMsg('Business Tools PIN updated.');
          } catch (err) {
            setPinErr(err.message);
          }
        }}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-sm"
      >
        <h2 className="font-bold text-slate-900">Business Tools PIN (4 or 6 Digits)</h2>
        {pinErr && <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{pinErr}</div>}
        <div className="grid gap-4 sm:grid-cols-2">
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            required
            placeholder="Old PIN (default: 1234)"
            value={pinForm.oldPin}
            onChange={(e) => setPinForm({ ...pinForm, oldPin: e.target.value.replace(/\D/g, '') })}
            className="rounded-xl border border-slate-300 px-3 py-2"
          />
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            required
            placeholder="New 4 or 6 digit PIN"
            value={pinForm.newPin}
            onChange={(e) => setPinForm({ ...pinForm, newPin: e.target.value.replace(/\D/g, '') })}
            className="rounded-xl border border-slate-300 px-3 py-2"
          />
        </div>
        <button type="submit" className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white">
          Update Business Tools PIN
        </button>
      </form>
    </div>
  );
}
