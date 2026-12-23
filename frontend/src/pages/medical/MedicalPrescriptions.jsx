import { useEffect, useState } from 'react';
import { CheckCircle2, Plus, X, XCircle } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { compressImage } from '../../lib/imageCompressor';
import { formatDateTime } from '../../lib/exportUtils';

export default function MedicalPrescriptions() {
  const [list, setList] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ customerName: '', customerMobile: '', doctorName: '', doctorRegNumber: '', notes: '' });
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');

  async function load() {
    const res = await apiRequest('/medical/prescriptions', { role: 'partner' });
    setList(res.prescriptions || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleUpload(e) {
    e.preventDefault();
    setError('');
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, v));
    if (file) {
      const finalFile = file.type?.startsWith('image/')
        ? (await compressImage(file, { maxDimension: 1000, targetMaxKB: 100 })).file
        : file;
      fd.append('file', finalFile);
    }
    await apiRequest('/medical/prescriptions', { method: 'POST', body: fd, isFormData: true, role: 'partner' });
    setModalOpen(false);
    setForm({ customerName: '', customerMobile: '', doctorName: '', doctorRegNumber: '', notes: '' });
    setFile(null);
    await load();
  }

  async function handleVerify(id, status) {
    setError('');
    try {
      await apiRequest(`/medical/prescriptions/${id}/verify`, {
        method: 'PATCH',
        role: 'partner',
        body: { status },
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Prescription Management</h1>
          <p className="text-sm text-slate-500">Optional prescription upload & manual Pharmacist verification for Schedule H, H1, X & Rx medicines</p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white"
        >
          <Plus className="h-4 w-4" />
          Upload Prescription
        </button>
      </div>

      {error && <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Patient</th>
              <th className="px-4 py-3">Doctor</th>
              <th className="px-4 py-3">Uploaded</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Pharmacist Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {list.map((rx) => (
              <tr key={rx._id}>
                <td className="px-4 py-3">
                  <div className="font-bold text-slate-900">{rx.customerName}</div>
                  <div className="text-xs text-slate-500">{rx.customerMobile}</div>
                </td>
                <td className="px-4 py-3 text-xs">
                  <div>{rx.doctorName || '-'}</div>
                  <div className="text-slate-500">{rx.doctorRegNumber}</div>
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(rx.createdAt)}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      rx.status === 'VERIFIED'
                        ? 'bg-emerald-100 text-emerald-700'
                        : rx.status === 'REJECTED'
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {rx.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  {rx.status === 'PENDING' ? (
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleVerify(rx._id, 'VERIFIED')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Verify
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVerify(rx._id, 'REJECTED')}
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-500">By {rx.verifiedBy || '-'}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Upload Prescription</h2>
              <button onClick={() => setModalOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleUpload} className="space-y-3 text-sm">
              <input required placeholder="Patient Name *" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input required placeholder="Patient Mobile *" value={form.customerMobile} onChange={(e) => setForm({ ...form, customerMobile: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input placeholder="Doctor Name" value={form.doctorName} onChange={(e) => setForm({ ...form, doctorName: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input placeholder="Doctor Reg. Number" value={form.doctorRegNumber} onChange={(e) => setForm({ ...form, doctorRegNumber: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input type="file" accept="image/*,.pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} className="w-full text-xs" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border px-4 py-2 font-semibold">Cancel</button>
                <button type="submit" className="rounded-xl bg-teal-600 px-5 py-2 font-semibold text-white">Upload</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
