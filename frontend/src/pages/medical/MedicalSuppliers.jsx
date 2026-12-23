import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../lib/exportUtils';

const emptyForm = { name: '', contactPerson: '', mobile: '', email: '', gstin: '', address: '', paymentTerms: 'Net 30' };

export default function MedicalSuppliers() {
  const { partner } = useAuth();
  const currency = partner?.settings?.currencySymbol || '₹';
  const [suppliers, setSuppliers] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);

  async function load() {
    const res = await apiRequest('/medical/suppliers', { role: 'partner' });
    setSuppliers(res.suppliers || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    if (editing) {
      await apiRequest(`/medical/suppliers/${editing._id}`, { method: 'PUT', role: 'partner', body: form });
    } else {
      await apiRequest('/medical/suppliers', { method: 'POST', role: 'partner', body: form });
    }
    setModalOpen(false);
    await load();
  }

  async function handleDelete(s) {
    if (!window.confirm(`Delete supplier "${s.name}"?`)) return;
    await apiRequest(`/medical/suppliers/${s._id}`, { method: 'DELETE', role: 'partner' });
    await load();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Suppliers</h1>
          <p className="text-sm text-slate-500">Manage wholesale pharma distributors and GSTIN details</p>
        </div>
        <button
          type="button"
          onClick={() => { setEditing(null); setForm(emptyForm); setModalOpen(true); }}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white"
        >
          <Plus className="h-4 w-4" />
          Add Supplier
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Supplier</th>
              <th className="px-4 py-3">Contact</th>
              <th className="px-4 py-3">GSTIN / Terms</th>
              <th className="px-4 py-3">Outstanding</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {suppliers.map((s) => (
              <tr key={s._id}>
                <td className="px-4 py-3">
                  <div className="font-bold text-slate-900">{s.name}</div>
                  <div className="text-xs text-slate-500">{s.address}</div>
                </td>
                <td className="px-4 py-3 text-xs">
                  <div>{s.contactPerson} • {s.mobile}</div>
                  <div className="text-slate-500">{s.email}</div>
                </td>
                <td className="px-4 py-3 text-xs">
                  <div className="font-mono">{s.gstin || '-'}</div>
                  <div className="text-slate-500">{s.paymentTerms}</div>
                </td>
                <td className="px-4 py-3 font-bold">{formatCurrency(s.outstandingBalance, currency)}</td>
                <td className="px-4 py-3 text-right">
                  <button onClick={() => { setEditing(s); setForm({ ...emptyForm, ...s }); setModalOpen(true); }} className="p-1.5 text-slate-500 hover:text-slate-900">
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button onClick={() => handleDelete(s)} className="p-1.5 text-slate-500 hover:text-rose-600">
                    <Trash2 className="h-4 w-4" />
                  </button>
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
              <h2 className="text-lg font-bold">{editing ? 'Edit Supplier' : 'Add Supplier'}</h2>
              <button onClick={() => setModalOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-sm">
              <input required placeholder="Supplier Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input placeholder="Contact Person" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input required placeholder="Mobile *" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input placeholder="GSTIN" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input placeholder="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input placeholder="Payment Terms" value={form.paymentTerms} onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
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
