import { useEffect, useState } from 'react';
import { apiRequest, resolveMediaUrl } from '../../lib/api';
import { compressImage, formatBytes } from '../../lib/imageCompressor';
import { useAuth } from '../../context/AuthContext';
import AdminPackagesSection from '../../components/AdminPackagesSection';

export default function AdminSettings() {
  const { admin, setAdmin } = useAuth();
  const [photoUploading, setPhotoUploading] = useState(false);
  const [profile, setProfile] = useState({ name: '', username: '', email: '' });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [platform, setPlatform] = useState({
    platformName: 'INMY Local Restaurant Bill',
    supportEmail: '',
    supportPhone: '',
    defaultCurrencySymbol: '₹',
    defaultPaperWidth: '80mm',
    defaultInvoicePrefix: 'INMY',
    defaultTaxRate: '0',
    defaultWhatsappCountryCode: '91',
    razorpayEnabled: false,
    razorpayKeyId: '',
    razorpayKeySecret: '',
    hasRazorpaySecret: false,
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/admin/settings', { role: 'admin' }).then((res) => {
      if (res.admin) {
        setProfile({
          name: res.admin.name || '',
          username: res.admin.username || '',
          email: res.admin.email || '',
        });
      }
      if (res.platform) {
        setPlatform({
          platformName: res.platform.platformName || 'INMY Local Restaurant Bill',
          supportEmail: res.platform.supportEmail || '',
          supportPhone: res.platform.supportPhone || '',
          defaultCurrencySymbol: res.platform.defaultCurrencySymbol || '₹',
          defaultPaperWidth: res.platform.defaultPaperWidth || '80mm',
          defaultInvoicePrefix: res.platform.defaultInvoicePrefix || 'INMY',
          defaultTaxRate: String(res.platform.defaultTaxRate ?? 0),
          defaultWhatsappCountryCode: res.platform.defaultWhatsappCountryCode || '91',
          razorpayEnabled: Boolean(res.platform.razorpayEnabled),
          razorpayKeyId: res.platform.razorpayKeyId || '',
          razorpayKeySecret: '',
          hasRazorpaySecret: Boolean(res.platform.hasRazorpaySecret),
        });
      }
    });
  }, []);

  async function saveProfile(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const res = await apiRequest('/admin/settings/profile', {
        method: 'PUT',
        role: 'admin',
        body: profile,
      });
      setAdmin(res.admin);
      setMessage('Admin profile updated.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function savePassword(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await apiRequest('/admin/settings/password', {
        method: 'PUT',
        role: 'admin',
        body: passwords,
      });
      setPasswords({ currentPassword: '', newPassword: '' });
      setMessage('Admin password updated.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function savePlatform(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await apiRequest('/admin/settings/platform', {
        method: 'PUT',
        role: 'admin',
        body: { ...platform, defaultTaxRate: Number(platform.defaultTaxRate || 0) },
      });
      setMessage('Platform & default billing settings updated.');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin Settings</h1>
        <p className="text-sm text-slate-500">Manage admin profile, password, and default billing settings</p>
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

      <form onSubmit={saveProfile} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3.5">
            {admin?.photoUrl ? (
              <img
                src={resolveMediaUrl(admin.photoUrl)}
                alt={admin.name || 'Admin'}
                className="h-14 w-14 rounded-full object-cover border-2 border-orange-400"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-orange-100 text-lg font-bold text-orange-700">
                {(profile.name || 'A').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div>
              <h2 className="text-base font-bold text-slate-900">Admin Profile</h2>
              <p className="text-xs text-slate-500">Upload profile photo (auto-compressed to KB)</p>
            </div>
          </div>
          <label className="cursor-pointer rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800">
            {photoUploading ? 'Uploading...' : 'Upload Photo'}
            <input
              type="file"
              accept="image/*"
              disabled={photoUploading}
              className="hidden"
              onChange={async (e) => {
                const raw = e.target.files?.[0];
                if (!raw) return;
                setPhotoUploading(true);
                setError('');
                setMessage('');
                try {
                  const { file, originalSize, compressedSize } = await compressImage(raw, {
                    maxDimension: 400,
                    targetMaxKB: 35,
                  });
                  const fd = new FormData();
                  fd.append('photo', file);
                  const res = await apiRequest('/admin/settings/photo', {
                    method: 'POST',
                    role: 'admin',
                    body: fd,
                    isFormData: true,
                  });
                  if (res.admin) setAdmin(res.admin);
                  setMessage(`Admin photo updated (${formatBytes(originalSize)} → ${formatBytes(compressedSize)})`);
                } catch (err) {
                  setError(err.message);
                } finally {
                  setPhotoUploading(false);
                  e.target.value = '';
                }
              }}
            />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Name</label>
            <input
              type="text"
              required
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Username</label>
            <input
              type="text"
              required
              value={profile.username}
              onChange={(e) => setProfile({ ...profile, username: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Email</label>
            <input
              type="email"
              required
              value={profile.email}
              onChange={(e) => setProfile({ ...profile, email: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <button type="submit" className="rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white">
          Save Profile
        </button>
      </form>

      <form onSubmit={savePassword} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-bold text-slate-900">Change Password</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <input
            type="password"
            required
            placeholder="Current Password"
            value={passwords.currentPassword}
            onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="New Password"
            value={passwords.newPassword}
            onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <button type="submit" className="rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white">
          Update Password
        </button>
      </form>

      <form onSubmit={savePlatform} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-bold text-slate-900">Platform & Default Billing Settings</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Platform Name</label>
            <input
              type="text"
              value={platform.platformName}
              onChange={(e) => setPlatform({ ...platform, platformName: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Support Email</label>
            <input
              type="email"
              value={platform.supportEmail}
              onChange={(e) => setPlatform({ ...platform, supportEmail: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Default Paper Width</label>
            <select
              value={platform.defaultPaperWidth}
              onChange={(e) => setPlatform({ ...platform, defaultPaperWidth: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="80mm">80mm</option>
              <option value="58mm">58mm</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Default Invoice Prefix</label>
            <input
              type="text"
              value={platform.defaultInvoicePrefix}
              onChange={(e) => setPlatform({ ...platform, defaultInvoicePrefix: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Default Currency Symbol</label>
            <input
              type="text"
              value={platform.defaultCurrencySymbol}
              onChange={(e) => setPlatform({ ...platform, defaultCurrencySymbol: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Default Tax Rate (%)</label>
            <input
              type="number"
              min="0"
              max="50"
              step="any"
              value={platform.defaultTaxRate}
              onChange={(e) => setPlatform({ ...platform, defaultTaxRate: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold text-slate-900">Razorpay Payment Gateway</div>
              <div className="text-xs text-slate-500">
                Used for partner package activations and month-end percentage commission payments
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={platform.razorpayEnabled}
                onChange={(e) => setPlatform({ ...platform, razorpayEnabled: e.target.checked })}
                className="rounded border-slate-300"
              />
              Enable Razorpay
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Razorpay Key ID</label>
              <input
                type="text"
                placeholder="rzp_test_... or rzp_live_..."
                value={platform.razorpayKeyId}
                onChange={(e) => setPlatform({ ...platform, razorpayKeyId: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Razorpay Key Secret {platform.hasRazorpaySecret && <span className="text-emerald-600">(Saved)</span>}
              </label>
              <input
                type="password"
                placeholder={platform.hasRazorpaySecret ? 'Leave blank to keep existing secret' : 'Enter Razorpay Key Secret'}
                value={platform.razorpayKeySecret}
                onChange={(e) => setPlatform({ ...platform, razorpayKeySecret: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>
        <button type="submit" className="rounded-xl bg-orange-600 px-5 py-2 text-sm font-semibold text-white">
          Save Platform Settings
        </button>
      </form>

      <AdminPackagesSection />
    </div>
  );
}
