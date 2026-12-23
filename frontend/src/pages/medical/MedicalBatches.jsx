import { useEffect, useState } from 'react';
import { Ban, CheckCircle2, Plus, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../lib/exportUtils';

export default function MedicalBatches() {
  const { partner } = useAuth();
  const currency = partner?.settings?.currencySymbol || '₹';

  const [batches, setBatches] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    medicineId: '',
    batchNumber: '',
    manufacturingDate: '',
    expiryDate: '',
    purchaseQuantity: '',
    purchasePrice: '',
    mrp: '',
    sellingPrice: '',
    supplierId: '',
    purchaseInvoiceNumber: '',
  });

  async function loadAll() {
    const [bRes, mRes, sRes] = await Promise.all([
      apiRequest('/medical/batches', { role: 'partner' }),
      apiRequest('/medical/medicines', { role: 'partner' }),
      apiRequest('/medical/suppliers', { role: 'partner' }),
    ]);
    setBatches(bRes.batches || []);
    setMedicines(mRes.medicines || []);
    setSuppliers(sRes.suppliers || []);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleAddBatch(e) {
    e.preventDefault();
    await apiRequest('/medical/batches', {
      method: 'POST',
      role: 'partner',
      body: {
        ...form,
        purchaseQuantity: Number(form.purchaseQuantity),
        purchasePrice: Number(form.purchasePrice),
        mrp: Number(form.mrp),
        sellingPrice: form.sellingPrice ? Number(form.sellingPrice) : undefined,
      },
    });
    setModalOpen(false);
    await loadAll();
  }

  async function handleToggleBlock(batch) {
    await apiRequest(`/medical/batches/${batch._id}/block`, {
      method: 'PATCH',
      role: 'partner',
      body: { isBlocked: !batch.isBlocked },
    });
    await loadAll();
  }

  const now = new Date();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Batch Management (FEFO)</h1>
          <p className="text-sm text-slate-500">Track batch numbers, expiry dates, pricing, and block recalled batches</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm({
              medicineId: medicines[0]?._id || '',
              batchNumber: '',
              manufacturingDate: '',
              expiryDate: '',
              purchaseQuantity: '',
              purchasePrice: '',
              mrp: '',
              sellingPrice: '',
              supplierId: '',
              purchaseInvoiceNumber: '',
            });
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
        >
          <Plus className="h-4 w-4" />
          Add Batch
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Medicine</th>
                <th className="px-4 py-3">Batch #</th>
                <th className="px-4 py-3">Expiry Date</th>
                <th className="px-4 py-3">Avail / Purch</th>
                <th className="px-4 py-3">MRP / Sell</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {batches.map((b) => {
                const expired = new Date(b.expiryDate) <= now;
                return (
                  <tr key={b._id}>
                    <td className="px-4 py-3 font-semibold text-slate-900">{b.medicineName}</td>
                    <td className="px-4 py-3 font-mono text-xs">{b.batchNumber}</td>
                    <td className="px-4 py-3 text-xs">
                      <span className={expired ? 'font-bold text-rose-600' : 'text-slate-700'}>
                        {new Date(b.expiryDate).toLocaleDateString('en-IN')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="font-bold text-slate-900">{b.availableQuantity}</span> / {b.purchaseQuantity}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {formatCurrency(b.mrp, currency)} / <span className="font-bold">{formatCurrency(b.sellingPrice, currency)}</span>
                    </td>
                    <td className="px-4 py-3">
                      {b.isBlocked ? (
                        <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">Blocked</span>
                      ) : expired ? (
                        <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">Expired</span>
                      ) : (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">Active</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleBlock(b)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-50"
                      >
                        {b.isBlocked ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <Ban className="h-3.5 w-3.5 text-rose-600" />}
                        {b.isBlocked ? 'Unblock' : 'Block'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Add Medicine Batch</h2>
              <button onClick={() => setModalOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleAddBatch} className="space-y-3 text-sm">
              <select required value={form.medicineId} onChange={(e) => setForm({ ...form, medicineId: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2">
                {medicines.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Batch Number *" value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input placeholder="Purchase Invoice #" value={form.purchaseInvoiceNumber} onChange={(e) => setForm({ ...form, purchaseInvoiceNumber: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <div>
                  <label className="text-xs text-slate-500">Mfg Date</label>
                  <input type="date" value={form.manufacturingDate} onChange={(e) => setForm({ ...form, manufacturingDate: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="text-xs text-slate-500">Expiry Date *</label>
                  <input type="date" required value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
                </div>
                <input type="number" required min="1" placeholder="Quantity *" value={form.purchaseQuantity} onChange={(e) => setForm({ ...form, purchaseQuantity: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="number" step="any" required placeholder="Purchase Price *" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="number" step="any" required placeholder="MRP *" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="number" step="any" placeholder="Selling Price" value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <select value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2">
                <option value="">Select Supplier (optional)</option>
                {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border px-4 py-2 font-semibold">Cancel</button>
                <button type="submit" className="rounded-xl bg-teal-600 px-5 py-2 font-semibold text-white">Save Batch</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
