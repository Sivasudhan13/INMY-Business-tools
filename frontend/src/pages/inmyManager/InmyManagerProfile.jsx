import { useState } from 'react';
import { Upload, UserCog } from 'lucide-react';
import { apiRequest, resolveMediaUrl } from '../../lib/api';
import { compressImage, formatBytes } from '../../lib/imageCompressor';
import { useAuth } from '../../context/AuthContext';

export default function InmyManagerProfile() {
  const { inmyManager, setInmyManager } = useAuth();
  const [form, setForm] = useState({
    name: inmyManager?.name || '',
    mobile: inmyManager?.mobile || '',
    email: inmyManager?.email || '',
    password: '',
  });
  const [photoFile, setPhotoFile] = useState(null);
  const [photoInfo, setPhotoInfo] = useState('');
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);

  async function handlePhoto(e) {
    const raw = e.target.files?.[0];
    if (!raw) return;
    const res = await compressImage(raw, { maxDimension: 400, targetMaxKB: 35 });
    setPhotoFile(res.file);
    setPhotoInfo(`Compressed: ${formatBytes(res.originalSize)} → ${formatBytes(res.compressedSize)}`);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      const fd = new FormData();
      fd.append('name', form.name);
      fd.append('mobile', form.mobile);
      fd.append('email', form.email);
      if (form.password) fd.append('password', form.password);
      if (photoFile) fd.append('photo', photoFile);

      const res = await apiRequest('/inmy-manager/profile', {
        method: 'PUT',
        role: 'inmy_manager',
        body: fd,
        isFormData: true,
      });
      setInmyManager(res.inmyManager);
      setForm({ ...form, password: '' });
      setPhotoFile(null);
      setMsg('Profile updated successfully!');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-xl space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">My Profile &amp; Photo</h1>

      <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-6">
        {inmyManager?.photoUrl ? (
          <img src={resolveMediaUrl(inmyManager.photoUrl)} alt={inmyManager.name} className="h-24 w-24 rounded-full object-cover border-2 border-violet-300" />
        ) : (
          <div className="flex h-24 w-24 items-center justify-center rounded-full bg-violet-100 text-violet-700">
            <UserCog className="h-10 w-10" />
          </div>
        )}
        <span className="mt-2.5 rounded-full border border-violet-300 bg-violet-100 px-3.5 py-1 text-xs font-bold text-violet-900 shadow-[0_4px_16px_rgba(167,139,250,0.65)]">
          {inmyManager?.roleTitle || 'INMY Manager'}
        </span>
      </div>

      {msg && <div className="rounded-xl bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700">{msg}</div>}

      <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-sm">
        <input required placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
        <input required placeholder="Mobile" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
        <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
        <input type="password" placeholder="New Password (optional)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2.5 text-xs text-slate-600">
          <Upload className="h-4 w-4" />
          <span>{photoFile ? photoFile.name : 'Upload / Change Profile Photo'}</span>
          <input type="file" accept="image/*" className="hidden" onChange={handlePhoto} />
        </label>
        {photoInfo && <p className="text-xs text-emerald-700">{photoInfo}</p>}
        <button type="submit" disabled={saving} className="w-full rounded-xl bg-violet-600 py-2.5 font-bold text-white">
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>
    </div>
  );
}
