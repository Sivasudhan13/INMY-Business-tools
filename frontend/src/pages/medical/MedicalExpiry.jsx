import { useEffect, useState } from 'react';
import { AlertTriangle, ShieldOff } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../lib/exportUtils';

export default function MedicalExpiry() {
  const { partner } = useAuth();
  const currency = partner?.settings?.currencySymbol || '₹';
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('expired');

  async function loadExpiry() {
    const res = await apiRequest('/medical/expiry', { role: 'partner' });
    setData(res);
  }

  useEffect(() => {
    loadExpiry();
  }, []);

  async function isolateBatch(batch) {
    await apiRequest('/medical/inventory/adjust', {
      method: 'POST',
      role: 'partner',
      body: {
        batchId: batch._id,
        type: 'EXPIRY_ISOLATION',
        quantityChange: 0,
        note: 'Isolated from Expiry Management Dashboard',
      },
    });
    await loadExpiry();
  }

  const buckets = [
    { key: 'expired', label: 'Expired', list: data?.expired || [], tone: 'bg-rose-50 text-rose-700 border-rose-200' },
    { key: 'within30', label: 'Expiring in 30 Days', list: data?.within30 || [], tone: 'bg-orange-50 text-orange-700 border-orange-200' },
    { key: 'within60', label: 'Expiring in 60 Days', list: data?.within60 || [], tone: 'bg-amber-50 text-amber-800 border-amber-200' },
    { key: 'within90', label: 'Expiring in 90 Days', list: data?.within90 || [], tone: 'bg-blue-50 text-blue-700 border-blue-200' },
  ];

  const activeList = buckets.find((b) => b.key === tab)?.list || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Expiry Management</h1>
          <p className="text-sm text-slate-500">Expired stock is automatically blocked from POS sales</p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-800">
          Estimated Expiry Loss: {formatCurrency(data?.expiryLossValue || 0, currency)}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {buckets.map((b) => (
          <button
            key={b.key}
            type="button"
            onClick={() => setTab(b.key)}
            className={`rounded-2xl border p-4 text-left transition ${b.tone} ${
              tab === b.key ? 'ring-2 ring-slate-900' : ''
            }`}
          >
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>{b.label}</span>
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-bold">{b.list.length} batches</div>
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Medicine</th>
              <th className="px-4 py-3">Batch #</th>
              <th className="px-4 py-3">Expiry Date</th>
              <th className="px-4 py-3">Qty</th>
              <th className="px-4 py-3">Supplier</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {activeList.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">No batches in this category.</td>
              </tr>
            ) : (
              activeList.map((b) => (
                <tr key={b._id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{b.medicineName}</td>
                  <td className="px-4 py-3 font-mono text-xs">{b.batchNumber}</td>
                  <td className="px-4 py-3 text-xs font-semibold">{new Date(b.expiryDate).toLocaleDateString('en-IN')}</td>
                  <td className="px-4 py-3 font-bold">{b.availableQuantity}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{b.supplierName || '-'}</td>
                  <td className="px-4 py-3 text-right">
                    {!b.isBlocked ? (
                      <button
                        type="button"
                        onClick={() => isolateBatch(b)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700"
                      >
                        <ShieldOff className="h-3.5 w-3.5" />
                        Isolate
                      </button>
                    ) : (
                      <span className="text-xs font-semibold text-slate-500">Isolated</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
