import { useEffect, useState } from 'react';
import { Award, IndianRupee, MessageCircle, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../lib/exportUtils';

const emptyForm = { name: '', mobile: '', email: '', address: '', notes: '' };

export default function StoreCRM({ businessType = 'retail' }) {
  const { partner } = useAuth();
  const currency = partner?.settings?.currencySymbol || '₹';
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [payModal, setPayModal] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [error, setError] = useState('');

  const notesPlaceholder =
    businessType === 'restaurant'
      ? 'Preferences / Allergies / Table note'
      : businessType === 'salon'
      ? 'Stylist / Hair & Skin preferences'
      : businessType === 'electronics'
      ? 'Device / Warranty / Service notes'
      : 'Customer preferences / Delivery notes';

  async function load() {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    const res = await apiRequest(`/partner/customers?${params.toString()}`, { role: 'partner' });
    setCustomers(res.customers || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        await apiRequest(`/partner/customers/${editing._id}`, {
          method: 'PUT',
          role: 'partner',
          body: form,
        });
      } else {
        await apiRequest('/partner/customers', {
          method: 'POST',
          role: 'partner',
          body: form,
        });
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(c) {
    if (!window.confirm(`Delete customer "${c.name}"?`)) return;
    await apiRequest(`/partner/customers/${c._id}`, { method: 'DELETE', role: 'partner' });
    await load();
  }

  async function handleRecordPayment(e) {
    e.preventDefault();
    if (!payModal) return;
    setError('');
    try {
      await apiRequest(`/partner/customers/${payModal._id}/payment`, {
        method: 'POST',
        role: 'partner',
        body: { amount: Number(payAmount) },
      });
      setPayModal(null);
      setPayAmount('');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Customers / CRM</h1>
          <p className="text-sm text-slate-500">Track customer visits, total spending, and preferences</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setForm(emptyForm);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
          Add Customer
        </button>
      </div>

      {error && <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          load();
        }}
        className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name, mobile, or code..."
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
          Search
        </button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Visits</th>
                <th className="px-4 py-3">Total Spent</th>
                <th className="px-4 py-3">Loyalty</th>
                <th className="px-4 py-3">Khata Due</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    No customers yet. Customers are automatically added when you generate bills.
                  </td>
                </tr>
              ) : (
                customers.map((c) => {
                  const due = Number(c.outstandingBalance || 0);
                  const pts = Number(c.loyaltyPoints || 0);
                  const waClean = String(c.mobile).replace(/\D/g, '');
                  const waText =
                    due > 0
                      ? encodeURIComponent(
                          `Hello ${c.name}, gentle reminder from ${partner?.restaurantName || 'our store'}: your pending Khata balance is ${formatCurrency(due, currency)}. Thank you!`
                        )
                      : '';
                  return (
                  <tr key={c._id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{c.name}</div>
                      <div className="text-xs text-slate-500">{c.customerCode}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium text-slate-800">{c.mobile}</div>
                      <div className="text-slate-500">{c.email || c.address || '-'}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold">{c.totalVisits}</td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {formatCurrency(c.totalSpent, currency)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800">
                        <Award className="h-3 w-3" /> {pts} pts
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {due > 0 ? (
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-rose-600">{formatCurrency(due, currency)}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setPayModal(c);
                              setPayAmount(String(due));
                            }}
                            className="inline-flex items-center gap-0.5 rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
                          >
                            <IndianRupee className="h-3 w-3" /> Pay
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-emerald-600">Settled</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 max-w-[180px] truncate">
                      {c.notes || '-'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <a
                          href={`https://wa.me/${waClean}${waText ? `?text=${waText}` : ''}`}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50"
                          title={due > 0 ? 'Send WhatsApp Due Reminder' : 'WhatsApp'}
                        >
                          <MessageCircle className="h-4 w-4" />
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(c);
                            setForm({
                              name: c.name,
                              mobile: c.mobile,
                              email: c.email || '',
                              address: c.address || '',
                              notes: c.notes || '',
                            });
                            setModalOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">{editing ? 'Edit Customer' : 'Add Customer'}</h2>
              <button onClick={() => setModalOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-sm">
              <input required placeholder="Customer Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input required placeholder="Mobile Number *" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input placeholder="Email (optional)" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input placeholder="Address (optional)" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <textarea placeholder={notesPlaceholder} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border px-4 py-2 font-semibold">Cancel</button>
                <button type="submit" className="rounded-xl bg-slate-900 px-5 py-2 font-semibold text-white">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {payModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Record Khata Payment</h2>
              <button onClick={() => setPayModal(null)}><X className="h-5 w-5" /></button>
            </div>
            <p className="mb-3 text-xs text-slate-600">
              Customer: <span className="font-bold text-slate-900">{payModal.name}</span> • Due:{' '}
              <span className="font-bold text-rose-600">{formatCurrency(payModal.outstandingBalance, currency)}</span>
            </p>
            <form onSubmit={handleRecordPayment} className="space-y-3 text-sm">
              <input
                type="number"
                min="1"
                step="any"
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="Amount received"
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPayModal(null)} className="rounded-xl border px-4 py-2 font-semibold">Cancel</button>
                <button type="submit" className="rounded-xl bg-emerald-600 px-5 py-2 font-semibold text-white hover:bg-emerald-700">
                  Receive Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
