import { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';

export default function StoreERP() {
  const { partner } = useAuth();
  const currency = partner?.settings?.currencySymbol || '₹';

  const [tab, setTab] = useState('purchases'); // 'purchases' | 'suppliers'
  const [suppliers, setSuppliers] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [products, setProducts] = useState([]);
  const [supModal, setSupModal] = useState(false);
  const [purModal, setPurModal] = useState(false);
  const [supForm, setSupForm] = useState({ name: '', contactPerson: '', mobile: '', gstin: '', paymentTerms: 'Net 30' });
  const [purForm, setPurForm] = useState({
    supplierId: '',
    invoiceNumber: '',
    productId: '',
    quantity: '',
    purchaseRate: '',
    paidAmount: '',
  });
  const [error, setError] = useState('');

  async function loadAll() {
    const [sRes, pRes, prodRes] = await Promise.all([
      apiRequest('/partner/suppliers', { role: 'partner' }),
      apiRequest('/partner/purchases', { role: 'partner' }),
      apiRequest('/partner/products', { role: 'partner' }),
    ]);
    setSuppliers(sRes.suppliers || []);
    setPurchases(pRes.purchases || []);
    setProducts(prodRes.products || []);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleAddSupplier(e) {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/partner/suppliers', { method: 'POST', role: 'partner', body: supForm });
      setSupModal(false);
      setSupForm({ name: '', contactPerson: '', mobile: '', gstin: '', paymentTerms: 'Net 30' });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddPurchase(e) {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/partner/purchases', {
        method: 'POST',
        role: 'partner',
        body: {
          ...purForm,
          quantity: Number(purForm.quantity),
          purchaseRate: Number(purForm.purchaseRate),
          paidAmount: Number(purForm.paidAmount || 0),
        },
      });
      setPurModal(false);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">ERP — Suppliers & Purchases</h1>
          <p className="text-sm text-slate-500">Record supplier purchase bills and automatically restock inventory</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSupModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-4 w-4" />
            Add Supplier
          </button>
          <button
            type="button"
            onClick={() => {
              setPurForm({
                supplierId: suppliers[0]?._id || '',
                invoiceNumber: `PUR-${Date.now().toString().slice(-5)}`,
                productId: products[0]?._id || '',
                quantity: '',
                purchaseRate: '',
                paidAmount: '',
              });
              setPurModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Record Purchase
          </button>
        </div>
      </div>

      {error && <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('purchases')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === 'purchases' ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-700'
          }`}
        >
          Purchase Invoices ({purchases.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('suppliers')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === 'suppliers' ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-700'
          }`}
        >
          Suppliers ({suppliers.length})
        </button>
      </div>

      {tab === 'purchases' ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Invoice #</th>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3">Details</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {purchases.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">No purchase invoices recorded yet.</td>
                </tr>
              ) : (
                purchases.map((p) => (
                  <tr key={p._id}>
                    <td className="px-4 py-3 font-bold text-slate-900">{p.invoiceNumber}</td>
                    <td className="px-4 py-3">{p.supplierName}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{p.notes}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(p.createdAt)}</td>
                    <td className="px-4 py-3 text-right font-bold">{formatCurrency(p.totalAmount, currency)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">GSTIN / Terms</th>
                <th className="px-4 py-3">Payable</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {suppliers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">No suppliers added yet.</td>
                </tr>
              ) : (
                suppliers.map((s) => (
                  <tr key={s._id}>
                    <td className="px-4 py-3 font-bold text-slate-900">{s.name}</td>
                    <td className="px-4 py-3 text-xs">{s.contactPerson} • {s.mobile}</td>
                    <td className="px-4 py-3 text-xs">{s.gstin || '-'} • {s.paymentTerms}</td>
                    <td className="px-4 py-3 font-semibold text-rose-600">
                      {formatCurrency(s.outstandingBalance, currency)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm(`Delete supplier "${s.name}"?`)) return;
                          await apiRequest(`/partner/suppliers/${s._id}`, { method: 'DELETE', role: 'partner' });
                          await loadAll();
                        }}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {supModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Add Supplier</h2>
              <button onClick={() => setSupModal(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleAddSupplier} className="space-y-3 text-sm">
              <input required placeholder="Supplier Name *" value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input placeholder="Contact Person" value={supForm.contactPerson} onChange={(e) => setSupForm({ ...supForm, contactPerson: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input required placeholder="Mobile *" value={supForm.mobile} onChange={(e) => setSupForm({ ...supForm, mobile: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input placeholder="GSTIN" value={supForm.gstin} onChange={(e) => setSupForm({ ...supForm, gstin: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input placeholder="Payment Terms" value={supForm.paymentTerms} onChange={(e) => setSupForm({ ...supForm, paymentTerms: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setSupModal(false)} className="rounded-xl border px-4 py-2 font-semibold">Cancel</button>
                <button type="submit" className="rounded-xl bg-slate-900 px-5 py-2 font-semibold text-white">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {purModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Record Purchase & Stock-In</h2>
              <button onClick={() => setPurModal(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleAddPurchase} className="space-y-3 text-sm">
              <select required value={purForm.supplierId} onChange={(e) => setPurForm({ ...purForm, supplierId: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2">
                <option value="">Select Supplier *</option>
                {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
              <input required placeholder="Purchase Invoice # *" value={purForm.invoiceNumber} onChange={(e) => setPurForm({ ...purForm, invoiceNumber: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <select required value={purForm.productId} onChange={(e) => setPurForm({ ...purForm, productId: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2">
                <option value="">Select Product *</option>
                {products.map((p) => <option key={p._id} value={p._id}>{p.name} (Stock: {p.stock})</option>)}
              </select>
              <div className="grid grid-cols-3 gap-2">
                <input type="number" required min="1" placeholder="Qty *" value={purForm.quantity} onChange={(e) => setPurForm({ ...purForm, quantity: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="number" step="any" required placeholder="Rate *" value={purForm.purchaseRate} onChange={(e) => setPurForm({ ...purForm, purchaseRate: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="number" step="any" placeholder="Paid" value={purForm.paidAmount} onChange={(e) => setPurForm({ ...purForm, paidAmount: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPurModal(false)} className="rounded-xl border px-4 py-2 font-semibold">Cancel</button>
                <button type="submit" className="rounded-xl bg-slate-900 px-5 py-2 font-semibold text-white">Save & Restock</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
