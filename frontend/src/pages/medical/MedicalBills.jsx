import { useEffect, useState } from 'react';
import { Eye, RotateCcw, Search } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';
import MedicalReceiptModal from '../../components/MedicalReceiptModal';

export default function MedicalBills() {
  const { partner } = useAuth();
  const currency = partner?.settings?.currencySymbol || '₹';
  const [sales, setSales] = useState([]);
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [selectedSale, setSelectedSale] = useState(null);

  async function load() {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    const res = await apiRequest(`/medical/sales?${params.toString()}`, { role: 'partner' });
    setSales(res.sales || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleReturn(sale) {
    if (!window.confirm(`Process full sales return & credit note for ${sale.invoiceNumber}?`)) return;
    await apiRequest(`/medical/sales/${sale._id}/return`, {
      method: 'POST',
      role: 'partner',
      body: { reason: 'Customer return' },
    });
    await load();
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Pharmacy Bills History</h1>
        <p className="text-sm text-slate-500">Search invoices, reprint, share on WhatsApp, or process sales returns</p>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); load(); }} className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex-1 min-w-[200px]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Invoice # or customer mobile/name..."
              className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm"
            />
          </div>
        </div>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Filter</button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Invoice #</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sales.map((s) => (
              <tr key={s._id}>
                <td className="px-4 py-3 font-bold text-slate-900">{s.invoiceNumber}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(s.createdAt)}</td>
                <td className="px-4 py-3 text-xs">
                  <div className="font-semibold">{s.customerName}</div>
                  <div className="text-slate-500">{s.customerMobile}</div>
                </td>
                <td className="px-4 py-3 font-bold">{formatCurrency(s.totalAmount, currency)}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.status === 'RETURNED' ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                    {s.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right space-x-1">
                  <button
                    type="button"
                    onClick={() => setSelectedSale(s)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    View / Print
                  </button>
                  {s.status !== 'RETURNED' && (
                    <button
                      type="button"
                      onClick={() => handleReturn(s)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Return
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedSale && (
        <MedicalReceiptModal sale={selectedSale} partner={partner} onClose={() => setSelectedSale(null)} />
      )}
    </div>
  );
}
