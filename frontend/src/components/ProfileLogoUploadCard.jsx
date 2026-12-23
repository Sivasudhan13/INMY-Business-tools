import { useState } from 'react';
import { Camera, CheckCircle2, Image as ImageIcon } from 'lucide-react';
import { apiRequest, resolveMediaUrl } from '../lib/api';
import { compressImage, formatBytes } from '../lib/imageCompressor';
import { useAuth } from '../context/AuthContext';

export default function ProfileLogoUploadCard() {
  const { partner, setPartner } = useAuth();
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  async function handleFileChange(e) {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setUploading(true);
    setStatus('');
    setError('');
    try {
      const { file, originalSize, compressedSize } = await compressImage(rawFile, {
        maxDimension: 480,
        targetMaxKB: 35,
      });
      const fd = new FormData();
      fd.append('logo', file);
      const res = await apiRequest('/partner/settings/logo', {
        method: 'POST',
        role: 'partner',
        body: fd,
        isFormData: true,
      });
      if (res?.partner) {
        setPartner(res.partner);
      }
      setStatus(
        `Uploaded to cloud (${formatBytes(originalSize)} → ${formatBytes(compressedSize)})`
      );
    } catch (err) {
      setError(err.message || 'Failed to upload profile image');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  const logoSrc = resolveMediaUrl(partner?.logoUrl);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
            {logoSrc ? (
              <img
                src={logoSrc}
                alt={partner?.restaurantName || 'Profile'}
                className="h-full w-full object-cover"
              />
            ) : (
              <ImageIcon className="h-7 w-7 text-slate-400" />
            )}
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Profile / Shop Photo</h2>
            <p className="text-xs text-slate-500">
              Single image only • Automatically compressed to KB before cloud upload
            </p>
            {status && (
              <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" /> {status}
              </p>
            )}
            {error && <p className="mt-1 text-xs font-semibold text-rose-600">{error}</p>}
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800">
          <Camera className="h-4 w-4" />
          {uploading ? 'Compressing & Uploading...' : logoSrc ? 'Change Photo' : 'Upload Photo'}
          <input
            type="file"
            accept="image/*"
            disabled={uploading}
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      </div>
    </div>
  );
}
