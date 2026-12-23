import { useEffect, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../lib/exportUtils';

export default function MedicalCustomers() {
  const { partner } = useAuth();
  const currency = partner?.settings?.currencySymbol || '₹';
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', mobile: '', email: '', address: '', notes: '' });

  async function load() {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    const res = await apiRequest(`/medical/customers?${params.toString()}`, { role: 'partner' });
    setCustomers(res.customers || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAdd(e) {
    e.preventDefault();
    await apiRequest('/medical/customers', { method: 'POST', role: 'partner', body: form });
    setModalOpen(false);
    setForm({ name: '', mobile: '', email: '', address: '', notes: '' });
    await load();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Customers / CRM</h1>
          <p className="text-sm text-slate-500">Track patient visits, total spending, notes, and outstanding balances</p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white"
        >
          <Plus className="h-4 w-4" />
          Add Customer
        </button>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); load(); }} className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-3.5">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name, mobile, or ID..."
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Search</button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Mobile / Email</th>
              <th className="px-4 py-3">Visits</th>
              <th className="px-4 py-3">Total Spent</th>
              <th className="px-4 py-3">Outstanding</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {customers.map((c) => (
              <tr key={c._id}>
                <td className="px-4 py-3">
                  <div className="font-bold text-slate-900">{c.name}</div>
                  <div className="text-xs text-slate-500">{c.customerCode}</div>
                </td>
                <td className="px-4 py-3 text-xs">
                  <div>{c.mobile}</div>
                  <div className="text-slate-500">{c.email || '-'}</div>
                </td>
                <td className="px-4 py-3">{c.totalVisits}</td>
                <td className="px-4 py-3 font-bold">{formatCurrency(c.totalSpent, currency)}</td>
                <td className="px-4 py-3 font-semibold text-rose-600">{formatCurrency(c.outstandingBalance, currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Add Customer</h2>
              <button onClick={() => setModalOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleAdd} className="space-y-3 text-sm">
              <input required placeholder="Customer Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input required placeholder="Mobile Number *" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input placeholder="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <textarea placeholder="Notes / Allergies" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border px-4 py-2 font-semibold">Cancel</button>
                <button type="submit" className="rounded-xl bg-teal-600 px-5 py-2 font-semibold text-white">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
