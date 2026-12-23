import { useEffect, useState } from 'react';
import { Image as ImageIcon, Pencil, Plus, QrCode, Search, Trash2, X } from 'lucide-react';
import { apiRequest, resolveMediaUrl } from '../../lib/api';
import { compressImage, formatBytes } from '../../lib/imageCompressor';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../lib/exportUtils';
import { STORE_CONFIG } from '../../lib/businessConfig';
import BarcodeScannerModal from '../../components/BarcodeScannerModal';

export default function StoreCatalog({ businessType = 'retail' }) {
  const cfg = STORE_CONFIG[businessType] || STORE_CONFIG.retail;
  const { partner } = useAuth();
  const currency = partner?.settings?.currencySymbol || '₹';

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [newCatName, setNewCatName] = useState('');
  const [selectedCat, setSelectedCat] = useState('All');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    category: '',
    price: '',
    mrp: '',
    gstRate: '0',
    unit: cfg.defaultUnit,
    barcode: '',
    warranty: '',
    size: '',
    color: '',
    imeiOrSerial: '',
    purity: '22K',
    weightGrams: '',
    makingCharge: '',
    wholesalePrice: '',
    stock: '20',
  });
  const [error, setError] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [imageInfo, setImageInfo] = useState('');

  async function handleImagePick(e) {
    const raw = e.target.files?.[0];
    if (!raw) return;
    const { file, originalSize, compressedSize } = await compressImage(raw, {
      maxDimension: 640,
      targetMaxKB: 45,
    });
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setImageInfo(`${formatBytes(originalSize)} → ${formatBytes(compressedSize)}`);
  }

  async function load() {
    const [catRes, prodRes] = await Promise.all([
      apiRequest('/partner/categories', { role: 'partner' }),
      apiRequest('/partner/products', { role: 'partner' }),
    ]);
    setCategories(catRes.categories || []);
    setProducts(prodRes.products || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAddCategory(e) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setError('');
    try {
      await apiRequest('/partner/categories', {
        method: 'POST',
        role: 'partner',
        body: { name: newCatName.trim() },
      });
      setNewCatName('');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteCategory(cat) {
    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    await apiRequest(`/partner/categories/${cat._id}`, { method: 'DELETE', role: 'partner' });
    await load();
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    setError('');
    try {
      const payload = {
        name: form.name,
        category: form.category || categories[0]?.name || 'General',
        price: Number(form.price),
        mrp: Number(form.mrp || form.price),
        gstRate: Number(form.gstRate || 0),
        unit: form.unit || cfg.defaultUnit,
        barcode: form.barcode,
        warranty: form.warranty,
        size: form.size,
        color: form.color,
        imeiOrSerial: form.imeiOrSerial,
        purity: form.purity,
        weightGrams: Number(form.weightGrams || 0),
        makingCharge: Number(form.makingCharge || 0),
        wholesalePrice: Number(form.wholesalePrice || 0),
        stock: Number(form.stock || 0),
      };
      const fd = new FormData();
      Object.entries(payload).forEach(([k, v]) => {
        if (v !== undefined && v !== null) fd.append(k, String(v));
      });
      if (imageFile) {
        fd.append('image', imageFile);
      }

      if (editing) {
        await apiRequest(`/partner/products/${editing._id}`, {
          method: 'PUT',
          role: 'partner',
          body: fd,
          isFormData: true,
        });
      } else {
        await apiRequest('/partner/products', {
          method: 'POST',
          role: 'partner',
          body: fd,
          isFormData: true,
        });
      }
      setModalOpen(false);
      setImageFile(null);
      setImagePreview('');
      setImageInfo('');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const filtered = products.filter((p) => {
    if (selectedCat !== 'All' && p.category !== selectedCat) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return p.name.toLowerCase().includes(q) || (p.barcode || '').toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{cfg.catalogLabel}</h1>
          <p className="text-sm text-slate-500">Create custom categories and manage {cfg.itemLabel.toLowerCase()}s</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setImageFile(null);
            setImagePreview('');
            setImageInfo('');
            setForm({
              name: '',
              category: categories[0]?.name || '',
              price: '',
              mrp: '',
              gstRate: '0',
              unit: cfg.defaultUnit,
              barcode: '',
              warranty: '',
              stock: '20',
            });
            setModalOpen(true);
          }}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold ${cfg.primaryBtn}`}
        >
          <Plus className="h-4 w-4" />
          Add {cfg.itemLabel}
        </button>
      </div>

      {error && <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      {/* Custom Categories Box */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">Your Custom Categories</h2>
          <form onSubmit={handleAddCategory} className="flex gap-2">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Create new category..."
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
            />
            <button type="submit" className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white">
              + Add Category
            </button>
          </form>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCat('All')}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
              selectedCat === 'All' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            All ({products.length})
          </button>
          {categories.map((cat) => (
            <div
              key={cat._id}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                selectedCat === cat.name ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              <button type="button" onClick={() => setSelectedCat(cat.name)}>{cat.name}</button>
              <button type="button" onClick={() => handleDeleteCategory(cat)} className="opacity-70 hover:opacity-100">×</button>
            </div>
          ))}
        </div>
      </div>

      {/* Product List */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="mb-4 relative max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or barcode..."
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <div key={p._id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  {p.imageUrl ? (
                    <img
                      src={resolveMediaUrl(p.imageUrl)}
                      alt={p.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="h-5 w-5 text-slate-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-slate-500">
                    {p.category} • {p.unit || 'pcs'} {p.barcode ? `• #${p.barcode}` : ''}
                  </div>
                  <div className="truncate text-sm font-bold text-slate-900">{p.name}</div>
                  <div className={`mt-1 text-sm font-semibold ${cfg.accentText}`}>
                    {formatCurrency(p.price, currency)}
                    <span className="ml-2 text-xs font-normal text-slate-500">Stock: {p.stock}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(p);
                    setImageFile(null);
                    setImagePreview(resolveMediaUrl(p.imageUrl));
                    setImageInfo('');
                    setForm({
                      name: p.name,
                      category: p.category,
                      price: String(p.price),
                      mrp: String(p.mrp || p.price),
                      gstRate: String(p.gstRate || 0),
                      unit: p.unit || cfg.defaultUnit,
                      barcode: p.barcode || '',
                      warranty: p.warranty || '',
                      stock: String(p.stock),
                    });
                    setModalOpen(true);
                  }}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm(`Delete "${p.name}"?`)) return;
                    await apiRequest(`/partner/products/${p._id}`, { method: 'DELETE', role: 'partner' });
                    await load();
                  }}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">{editing ? `Edit ${cfg.itemLabel}` : `Add ${cfg.itemLabel}`}</h2>
              <button onClick={() => setModalOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSaveProduct} className="space-y-3 text-sm">
              <input required placeholder={`${cfg.itemLabel} Name *`} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  list="store-categories-list"
                  placeholder="Category (type or select) *"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3 py-2"
                />
                <datalist id="store-categories-list">
                  {categories.map((c) => <option key={c._id} value={c.name} />)}
                </datalist>
                <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="rounded-xl border border-slate-300 bg-white px-3 py-2">
                  {cfg.units.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
                <input type="number" step="any" required placeholder="Selling Price *" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="number" step="any" placeholder="MRP" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="number" required placeholder="Stock Qty *" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input type="number" step="any" placeholder="GST %" value={form.gstRate} onChange={(e) => setForm({ ...form, gstRate: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <div className="flex gap-2">
                <input
                  placeholder="Barcode / QR Code (Optional)"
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
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <QrCode className="h-4 w-4" />
                  Scan
                </button>
              </div>
              {cfg.showWarranty && (
                <input placeholder="Warranty (e.g. 1 Year)" value={form.warranty} onChange={(e) => setForm({ ...form, warranty: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              )}
              {cfg.showSizeColor && (
                <div className="grid grid-cols-2 gap-3">
                  <input placeholder="Size (e.g. M, L, XL, 32)" value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                  <input placeholder="Color (e.g. Blue, Red)" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                </div>
              )}
              {(cfg.showImeiWarranty || businessType === 'electronics') && (
                <input placeholder="IMEI / Serial Number (Optional)" value={form.imeiOrSerial} onChange={(e) => setForm({ ...form, imeiOrSerial: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              )}
              {cfg.showJewelleryWeight && (
                <div className="grid grid-cols-3 gap-2">
                  <input placeholder="Purity (22K/24K)" value={form.purity} onChange={(e) => setForm({ ...form, purity: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                  <input type="number" step="any" placeholder="Weight (g)" value={form.weightGrams} onChange={(e) => setForm({ ...form, weightGrams: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                  <input type="number" step="any" placeholder="Making Charge" value={form.makingCharge} onChange={(e) => setForm({ ...form, makingCharge: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                </div>
              )}
              {cfg.showWholesalePrice && (
                <input type="number" step="any" placeholder="Wholesale Price (Optional)" value={form.wholesalePrice} onChange={(e) => setForm({ ...form, wholesalePrice: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {cfg.itemLabel} Image (Auto-compressed to KB)
                </label>
                <div className="flex items-center gap-3">
                  {imagePreview && (
                    <img
                      src={imagePreview}
                      alt="Preview"
                      className="h-12 w-12 rounded-xl border border-slate-200 object-cover"
                    />
                  )}
                  <div className="flex-1">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImagePick}
                      className="w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
                    />
                    {imageInfo && (
                      <p className="mt-1 text-[11px] font-semibold text-emerald-700">{imageInfo}</p>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border px-4 py-2 font-semibold">Cancel</button>
                <button type="submit" className={`rounded-xl px-5 py-2 font-semibold ${cfg.primaryBtn}`}>Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {scannerOpen && (
        <BarcodeScannerModal
          title="Scan Product Barcode / QR (Optional)"
          onDetected={(code) => setForm((prev) => ({ ...prev, barcode: code }))}
          onClose={() => setScannerOpen(false)}
        />
      )}
    </div>
  );
}
