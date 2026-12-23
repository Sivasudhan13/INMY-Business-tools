import { useEffect, useState } from 'react';
import { History, SlidersHorizontal } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatDateTime } from '../../lib/exportUtils';

export default function MedicalInventory() {
  const [tab, setTab] = useState('stock');
  const [medicines, setMedicines] = useState([]);
  const [batches, setBatches] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [adjustModal, setAdjustModal] = useState(null);
  const [adjForm, setAdjForm] = useState({ type: 'ADJUSTMENT', quantityChange: '', note: '' });
  const [error, setError] = useState('');

  async function loadAll() {
    const [mRes, bRes, tRes] = await Promise.all([
      apiRequest('/medical/medicines', { role: 'partner' }),
      apiRequest('/medical/batches?onlyAvailable=true', { role: 'partner' }),
      apiRequest('/medical/inventory/transactions', { role: 'partner' }),
    ]);
    setMedicines(mRes.medicines || []);
    setBatches(bRes.batches || []);
    setTransactions(tRes.transactions || []);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleAdjust(e) {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/medical/inventory/adjust', {
        method: 'POST',
        role: 'partner',
        body: {
          batchId: adjustModal._id,
          type: adjForm.type,
          quantityChange: Number(adjForm.quantityChange),
          note: adjForm.note,
        },
      });
      setAdjustModal(null);
      setAdjForm({ type: 'ADJUSTMENT', quantityChange: '', note: '' });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Medicine Inventory</h1>
          <p className="text-sm text-slate-500">Available stock, low-stock alerts, adjustments, and transaction history</p>
        </div>
        <button
          type="button"
          onClick={() => setTab(tab === 'stock' ? 'history' : 'stock')}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold"
        >
          <History className="h-4 w-4" />
          {tab === 'stock' ? 'Transaction History' : 'Current Stock'}
        </button>
      </div>

      {error && <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      {tab === 'stock' ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-200 px-4 py-3 font-bold text-sm text-slate-900">
              Medicine Stock Summary
            </div>
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Medicine</th>
                  <th className="px-4 py-2.5">Reorder Level</th>
                  <th className="px-4 py-2.5">Available</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {medicines.map((m) => (
                  <tr key={m._id}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{m.name}</td>
                    <td className="px-4 py-2.5 text-slate-500">{m.reorderLevel}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          m.availableStock <= m.reorderLevel
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {m.availableStock}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-200 px-4 py-3 font-bold text-sm text-slate-900">
              Active Batches (Adjust / Damaged / Return)
            </div>
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Medicine / Batch</th>
                  <th className="px-4 py-2.5">Qty</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {batches.map((b) => (
                  <tr key={b._id}>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-900">{b.medicineName}</div>
                      <div className="text-xs text-slate-500">Batch: {b.batchNumber}</div>
                    </td>
                    <td className="px-4 py-2.5 font-bold">{b.availableQuantity}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setAdjustModal(b)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-50"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        Adjust
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Medicine / Batch</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Change</th>
                <th className="px-4 py-3">By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.map((tx) => (
                <tr key={tx._id}>
                  <td className="px-4 py-2.5 text-xs text-slate-500">{formatDateTime(tx.createdAt)}</td>
                  <td className="px-4 py-2.5">
                    <div className="font-semibold">{tx.medicineName}</div>
                    <div className="text-xs text-slate-500">{tx.batchNumber}</div>
                  </td>
                  <td className="px-4 py-2.5 text-xs font-semibold">{tx.type}</td>
                  <td className={`px-4 py-2.5 font-bold ${tx.quantityChange >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {tx.quantityChange >= 0 ? `+${tx.quantityChange}` : tx.quantityChange}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">{tx.performedBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {adjustModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">
              Adjust Batch: {adjustModal.batchNumber}
            </h3>
            <p className="text-xs text-slate-500">
              {adjustModal.medicineName} (Current: {adjustModal.availableQuantity})
            </p>
            <form onSubmit={handleAdjust} className="mt-4 space-y-3">
              <select
                value={adjForm.type}
                onChange={(e) => setAdjForm({ ...adjForm, type: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="ADJUSTMENT">Stock Adjustment</option>
                <option value="DAMAGED">Damaged Stock</option>
                <option value="PURCHASE_RETURN">Return to Supplier</option>
                <option value="TRANSFER">Stock Transfer</option>
              </select>
              <input
                type="number"
                required
                placeholder="Qty change (e.g. -5 or +10)"
                value={adjForm.quantityChange}
                onChange={(e) => setAdjForm({ ...adjForm, quantityChange: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Reason / Note"
                value={adjForm.note}
                onChange={(e) => setAdjForm({ ...adjForm, note: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setAdjustModal(null)} className="rounded-xl border px-3 py-2 text-xs font-semibold">
                  Cancel
                </button>
                <button type="submit" className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white">
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
