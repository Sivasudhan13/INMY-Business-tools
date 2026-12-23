import { useEffect, useState } from 'react';
import { Eye, MessageCircle, Printer, Search, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';
import ReceiptModal from '../../components/ReceiptModal';

export default function PartnerBills() {
  const { partner } = useAuth();
  const currency = partner?.settings?.currencySymbol || '₹';

  const [bills, setBills] = useState([]);
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedBill, setSelectedBill] = useState(null);

  async function loadBills() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      const res = await apiRequest(`/partner/bills?${params.toString()}`, { role: 'partner' });
      setBills(res.bills || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBills();
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Bills History</h1>
        <p className="text-sm text-slate-500">Search invoices, reprint thermal receipts, or re-share via WhatsApp</p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadBills();
        }}
        className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4"
      >
        <div className="flex-1 min-w-[200px]">
          <label className="mb-1 block text-xs font-medium text-slate-500">
            Invoice # or Customer Mobile
          </label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice or mobile..."
              className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm"
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">From Date</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">To Date</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Filter
        </button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Invoice #</th>
                <th className="px-4 py-3">Date & Time</th>
                <th className="px-4 py-3">Customer Mobile</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Loading bills...
                  </td>
                </tr>
              ) : bills.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No bills found.
                  </td>
                </tr>
              ) : (
                bills.map((bill) => (
                  <tr key={bill._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-slate-900">{bill.invoiceNumber}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(bill.createdAt)}</td>
                    <td className="px-4 py-3 text-slate-700">{bill.customerMobile}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {bill.items?.reduce((s, i) => s + i.quantity, 0)} items
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {formatCurrency(bill.totalAmount, currency)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedBill(bill)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <Printer className="h-3.5 w-3.5" />
                          <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                          View / Share / Print
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`Delete invoice ${bill.invoiceNumber}?`)) return;
                            await apiRequest(`/partner/bills/${bill._id}`, { method: 'DELETE', role: 'partner' });
                            loadBills();
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete Bill"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedBill && (
        <ReceiptModal
          bill={selectedBill}
          partner={partner}
          onClose={() => setSelectedBill(null)}
          onBillUpdated={(updated) => {
            setSelectedBill(updated);
            setBills((prev) => prev.map((b) => (b._id === updated._id ? updated : b)));
          }}
        />
      )}
    </div>
  );
}
