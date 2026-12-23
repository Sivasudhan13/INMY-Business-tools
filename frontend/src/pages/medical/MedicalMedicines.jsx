import { useEffect, useState } from 'react';
import { Pencil, Plus, QrCode, Search, Trash2, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../lib/exportUtils';
import BarcodeScannerModal from '../../components/BarcodeScannerModal';

const MED_CATEGORIES = [
  'Tablets',
  'Capsules',
  'Syrups',
  'Injections',
  'Creams',
  'Ointments',
  'Drops',
  'Medical Devices',
  'Surgical Products',
  'Personal Care',
  'Other Pharmacy Products',
];

const emptyForm = {
  name: '',
  genericName: '',
  brandName: '',
  category: 'Tablets',
  manufacturer: '',
  composition: '',
  strength: '',
  dosageForm: '',
  packSize: '',
  barcode: '',
  hsnCode: '',
  gstRate: '12',
  purchasePrice: '0',
  mrp: '',
  sellingPrice: '',
  reorderLevel: '10',
  prescriptionRequired: false,
  scheduleType: 'NONE',
  status: 'active',
};

export default function MedicalMedicines() {
  const { partner } = useAuth();
  const currency = partner?.settings?.currencySymbol || '₹';

  const [medicines, setMedicines] = useState([]);
  const [customCategories, setCustomCategories] = useState([]);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');

  const allCategories = Array.from(
    new Set([...MED_CATEGORIES, ...customCategories.map((c) => c.name)])
  );

  async function loadMedicines() {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (category !== 'All') params.set('category', category);
    const [medRes, catRes] = await Promise.all([
      apiRequest(`/medical/medicines?${params.toString()}`, { role: 'partner' }),
      apiRequest('/medical/categories', { role: 'partner' }),
    ]);
    setMedicines(medRes.medicines || []);
    setCustomCategories(catRes.categories || []);
  }

  async function handleAddCategory(e) {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    setError('');
    try {
      await apiRequest('/medical/categories', {
        method: 'POST',
        role: 'partner',
        body: { name: newCategoryName.trim() },
      });
      setNewCategoryName('');
      await loadMedicines();
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadMedicines();
  }, [category]);

  function openEdit(m) {
    setEditing(m);
    setForm({
      ...emptyForm,
      ...m,
      gstRate: String(m.gstRate ?? 12),
      purchasePrice: String(m.purchasePrice ?? 0),
      mrp: String(m.mrp ?? 0),
      sellingPrice: String(m.sellingPrice ?? 0),
      reorderLevel: String(m.reorderLevel ?? 10),
    });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    try {
      const payload = {
        ...form,
        gstRate: Number(form.gstRate || 0),
        purchasePrice: Number(form.purchasePrice || 0),
        mrp: Number(form.mrp),
        sellingPrice: Number(form.sellingPrice),
        reorderLevel: Number(form.reorderLevel || 0),
      };
      if (editing) {
        await apiRequest(`/medical/medicines/${editing._id}`, {
          method: 'PUT',
          role: 'partner',
          body: payload,
        });
      } else {
        await apiRequest('/medical/medicines', {
          method: 'POST',
          role: 'partner',
          body: payload,
        });
      }
      setModalOpen(false);
      await loadMedicines();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(m) {
    if (!window.confirm(`Delete "${m.name}"?`)) return;
    await apiRequest(`/medical/medicines/${m._id}`, { method: 'DELETE', role: 'partner' });
    await loadMedicines();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Medicine Master</h1>
          <p className="text-sm text-slate-500">Manage medicines, HSN, GST, barcode, and Schedule H/H1/X flags</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setForm(emptyForm);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
        >
          <Plus className="h-4 w-4" />
          Add Medicine
        </button>
      </div>

      {error && <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      {/* Custom Medicine Categories */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-bold uppercase text-slate-600">Custom Medicine Categories</span>
          <form onSubmit={handleAddCategory} className="flex gap-2">
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="New category name..."
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
            />
            <button type="submit" className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white">
              + Add Category
            </button>
          </form>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {customCategories.length === 0 ? (
            <span className="text-xs text-slate-400">Using default pharmacy categories. Add your own above.</span>
          ) : (
            customCategories.map((c) => (
              <span key={c._id} className="inline-flex items-center gap-1.5 rounded-xl bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
                {c.name}
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/medical/categories/${c._id}`, { method: 'DELETE', role: 'partner' });
                    await loadMedicines();
                  }}
                >
                  ×
                </button>
              </span>
            ))
          )}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadMedicines();
        }}
        className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
      >
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, generic, brand, or barcode..."
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="All">All Categories</option>
          {allCategories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
          Search
        </button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Medicine</th>
                <th className="px-4 py-3">Category / Schedule</th>
                <th className="px-4 py-3">Barcode / HSN</th>
                <th className="px-4 py-3">MRP / Selling</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {medicines.map((m) => (
                <tr key={m._id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900">{m.name}</div>
                    <div className="text-xs text-slate-500">
                      {m.genericName} {m.manufacturer ? `• ${m.manufacturer}` : ''}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div>{m.category}</div>
                    {(m.prescriptionRequired || m.scheduleType !== 'NONE') && (
                      <span className="mt-0.5 inline-block rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                        Rx {m.scheduleType !== 'NONE' ? `Schedule ${m.scheduleType}` : ''}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    <div>{m.barcode || '-'}</div>
                    <div>HSN: {m.hsnCode || '-'} ({m.gstRate}% GST)</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="text-slate-500">MRP: {formatCurrency(m.mrp, currency)}</div>
                    <div className="font-bold text-teal-700">{formatCurrency(m.sellingPrice, currency)}</div>
                  </td>
                  <td className="px-4 py-3">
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
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => openEdit(m)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button onClick={() => handleDelete(m)} className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editing ? 'Edit Medicine' : 'Add New Medicine'}
              </h2>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Medicine Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input placeholder="Generic Name" value={form.genericName} onChange={(e) => setForm({ ...form, genericName: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input placeholder="Brand Name" value={form.brandName} onChange={(e) => setForm({ ...form, brandName: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-xl border border-slate-300 bg-white px-3 py-2">
                  {allCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input placeholder="Manufacturer" value={form.manufacturer} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input placeholder="Composition" value={form.composition} onChange={(e) => setForm({ ...form, composition: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input placeholder="Strength (e.g. 500mg)" value={form.strength} onChange={(e) => setForm({ ...form, strength: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input placeholder="Pack Size (e.g. 10 Tabs)" value={form.packSize} onChange={(e) => setForm({ ...form, packSize: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <div className="flex gap-1.5">
                  <input
                    placeholder="Barcode / QR (Optional)"
                    value={form.barcode}
                    onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.preventDefault();
                    }}
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2"
                  />
                  <button
                    type="button"
                    onClick={() => setScannerOpen(true)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <QrCode className="h-4 w-4" />
                  </button>
                </div>
                <input placeholder="HSN Code" value={form.hsnCode} onChange={(e) => setForm({ ...form, hsnCode: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="number" step="any" placeholder="GST Rate (%)" value={form.gstRate} onChange={(e) => setForm({ ...form, gstRate: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="number" step="any" placeholder="Purchase Price" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="number" step="any" required placeholder="MRP *" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="number" step="any" required placeholder="Selling Price *" value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="number" placeholder="Reorder Level" value={form.reorderLevel} onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <select value={form.scheduleType} onChange={(e) => setForm({ ...form, scheduleType: e.target.value })} className="rounded-xl border border-slate-300 bg-white px-3 py-2">
                  <option value="NONE">Schedule: None (OTC)</option>
                  <option value="H">Schedule H</option>
                  <option value="H1">Schedule H1</option>
                  <option value="X">Schedule X</option>
                </select>
              </div>

              <label className="flex items-center gap-2 pt-1 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={form.prescriptionRequired}
                  onChange={(e) => setForm({ ...form, prescriptionRequired: e.target.checked })}
                />
                Prescription Required
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 font-semibold">
                  Cancel
                </button>
                <button type="submit" className="rounded-xl bg-teal-600 px-5 py-2 font-semibold text-white">
                  Save Medicine
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {scannerOpen && (
        <BarcodeScannerModal
          title="Scan Medicine Barcode / QR (Optional)"
          onDetected={(code) => setForm((prev) => ({ ...prev, barcode: code }))}
          onClose={() => setScannerOpen(false)}
        />
      )}
    </div>
  );
}
