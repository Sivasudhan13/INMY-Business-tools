import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';

export default function MedicalPurchases() {
  const { partner } = useAuth();
  const currency = partner?.settings?.currencySymbol || '₹';

  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    supplierId: '',
    invoiceNumber: '',
    paidAmount: '',
    medicineId: '',
    batchNumber: '',
    expiryDate: '',
    quantity: '',
    purchaseRate: '',
    mrp: '',
    gstRate: '12',
  });

  async function loadAll() {
    const [pRes, sRes, mRes] = await Promise.all([
      apiRequest('/medical/purchases', { role: 'partner' }),
      apiRequest('/medical/suppliers', { role: 'partner' }),
      apiRequest('/medical/medicines', { role: 'partner' }),
    ]);
    setPurchases(pRes.purchases || []);
    setSuppliers(sRes.suppliers || []);
    setMedicines(mRes.medicines || []);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    await apiRequest('/medical/purchases', {
      method: 'POST',
      role: 'partner',
      body: {
        supplierId: form.supplierId,
        invoiceNumber: form.invoiceNumber,
        paidAmount: Number(form.paidAmount || 0),
        items: [
          {
            medicineId: form.medicineId,
            batchNumber: form.batchNumber,
            expiryDate: form.expiryDate,
            quantity: Number(form.quantity),
            purchaseRate: Number(form.purchaseRate),
            mrp: Number(form.mrp),
            gstRate: Number(form.gstRate || 0),
          },
        ],
      },
    });
    setModalOpen(false);
    await loadAll();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Purchase Management</h1>
          <p className="text-sm text-slate-500">Record supplier purchase invoices and auto-create medicine batches</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm({
              supplierId: suppliers[0]?._id || '',
              invoiceNumber: `PUR-${Date.now().toString().slice(-5)}`,
              paidAmount: '',
              medicineId: medicines[0]?._id || '',
              batchNumber: '',
              expiryDate: '',
              quantity: '',
              purchaseRate: '',
              mrp: '',
              gstRate: '12',
            });
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white"
        >
          <Plus className="h-4 w-4" />
          Record Purchase
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Invoice #</th>
              <th className="px-4 py-3">Supplier</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Paid</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {purchases.map((p) => (
              <tr key={p._id}>
                <td className="px-4 py-3 font-bold text-slate-900">{p.invoiceNumber}</td>
                <td className="px-4 py-3">{p.supplierName}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(p.purchaseDate)}</td>
                <td className="px-4 py-3 font-bold">{formatCurrency(p.totalAmount, currency)}</td>
                <td className="px-4 py-3 text-emerald-700 font-semibold">{formatCurrency(p.paidAmount, currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Record Purchase Invoice</h2>
              <button onClick={() => setModalOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-sm">
              <select required value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2">
                <option value="">Select Supplier *</option>
                {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Supplier Invoice # *" value={form.invoiceNumber} onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="number" step="any" placeholder="Paid Amount" value={form.paidAmount} onChange={(e) => setForm({ ...form, paidAmount: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <select required value={form.medicineId} onChange={(e) => setForm({ ...form, medicineId: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2">
                <option value="">Select Medicine *</option>
                {medicines.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Batch Number *" value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="date" required value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="number" required min="1" placeholder="Quantity *" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="number" step="any" required placeholder="Purchase Rate *" value={form.purchaseRate} onChange={(e) => setForm({ ...form, purchaseRate: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="number" step="any" required placeholder="MRP *" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="number" step="any" placeholder="GST %" value={form.gstRate} onChange={(e) => setForm({ ...form, gstRate: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border px-4 py-2 font-semibold">Cancel</button>
                <button type="submit" className="rounded-xl bg-teal-600 px-5 py-2 font-semibold text-white">Save Purchase</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
