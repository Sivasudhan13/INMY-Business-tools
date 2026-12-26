import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  History,
  Pencil,
  Plus,
  QrCode,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiRequest, resolveMediaUrl } from '../../lib/api';
import { compressImage, formatBytes } from '../../lib/imageCompressor';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';
import BarcodeScannerModal from '../../components/BarcodeScannerModal';

const DEFAULT_CATEGORIES = ['Food', 'Beverages', 'Snacks', 'Meals', 'Desserts', 'Others'];

const emptyForm = {
  name: '',
  category: 'Food',
  price: '',
  stock: '',
  lowStockThreshold: '5',
  barcode: '',
  description: '',
};

export default function PartnerInventory() {
  const { partner } = useAuth();
  const currency = partner?.settings?.currencySymbol || '₹';

  const [tab, setTab] = useState('products'); // 'products' | 'history'
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Add/Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [imageFile, setImageFile] = useState(null);
  const [imageStats, setImageStats] = useState('');
  const [saving, setSaving] = useState(false);

  // Quick stock modal
  const [stockModal, setStockModal] = useState(null);
  const [stockQty, setStockQty] = useState('');
  const [stockMode, setStockMode] = useState('add');
  const [stockNote, setStockNote] = useState('');

  async function loadData() {
    try {
      const [prodRes, catRes, txRes] = await Promise.all([
        apiRequest('/partner/products', { role: 'partner' }),
        apiRequest('/partner/categories', { role: 'partner' }),
        apiRequest('/partner/stock-transactions', { role: 'partner' }),
      ]);
      setProducts(prodRes.products || []);
      setCategories(catRes.categories || []);
      setTransactions(txRes.transactions || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const categoryOptions = Array.from(
    new Set([...DEFAULT_CATEGORIES, ...categories.map((c) => c.name)])
  );

  const filteredProducts = products.filter((p) => {
    if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
    if (lowStockOnly && p.stock > p.lowStockThreshold) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (!p.name.toLowerCase().includes(q) && !p.category.toLowerCase().includes(q)) {
        return false;
      }
    }
    return true;
  });

  function openCreate() {
    setEditingProduct(null);
    setForm(emptyForm);
    setImageFile(null);
    setImageStats('');
    setModalOpen(true);
  }

  function openEdit(product) {
    setEditingProduct(product);
    setForm({
      name: product.name,
      category: product.category,
      price: String(product.price),
      stock: String(product.stock),
      lowStockThreshold: String(product.lowStockThreshold),
      barcode: product.barcode || '',
      description: product.description || '',
    });
    setImageFile(null);
    setImageStats('');
    setModalOpen(true);
  }

  async function handleImageSelect(e) {
    const raw = e.target.files?.[0];
    if (!raw) {
      setImageFile(null);
      setImageStats('');
      return;
    }
    try {
      const res = await compressImage(raw, { maxDimension: 600, targetMaxKB: 40 });
      setImageFile(res.file);
      setImageStats(
        `Compressed: ${formatBytes(res.originalSize)} → ${formatBytes(res.compressedSize)} (${res.savingsPercent}% smaller)`
      );
    } catch {
      setImageFile(raw);
      setImageStats('');
    }
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('name', form.name);
      fd.append('category', form.category);
      fd.append('price', form.price);
      fd.append('stock', form.stock || '0');
      fd.append('lowStockThreshold', form.lowStockThreshold || '5');
      fd.append('barcode', form.barcode || '');
      fd.append('description', form.description);
      if (imageFile) {
        fd.append('image', imageFile);
      }

      if (editingProduct) {
        await apiRequest(`/partner/products/${editingProduct._id}`, {
          method: 'PUT',
          body: fd,
          isFormData: true,
          role: 'partner',
        });
      } else {
        await apiRequest('/partner/products', {
          method: 'POST',
          body: fd,
          isFormData: true,
          role: 'partner',
        });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(product) {
    if (!window.confirm(`Delete "${product.name}"?`)) return;
    try {
      await apiRequest(`/partner/products/${product._id}`, {
        method: 'DELETE',
        role: 'partner',
      });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleQuickStockSubmit(e) {
    e.preventDefault();
    if (!stockModal) return;
    try {
      await apiRequest(`/partner/products/${stockModal._id}/stock`, {
        method: 'PATCH',
        role: 'partner',
        body: {
          mode: stockMode,
          quantity: Number(stockQty),
          note: stockNote,
        },
      });
      setStockModal(null);
      setStockQty('');
      setStockNote('');
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Inventory Management</h1>
          <p className="text-sm text-slate-500">Manage products, stock quantities, and low-stock alerts</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab(tab === 'products' ? 'history' : 'products')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <History className="h-4 w-4" />
            {tab === 'products' ? 'Stock History' : 'Back to Products'}
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
          >
            <Plus className="h-4 w-4" />
            Add Product
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {tab === 'products' ? (
        <>
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products..."
                className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-orange-500 focus:outline-none"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="All">All Categories</option>
              {categoryOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
                className="accent-orange-600"
              />
              Low Stock Only
            </label>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">Stock</th>
                    <th className="px-4 py-3">Alert At</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        Loading inventory...
                      </td>
                    </tr>
                  ) : filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        No products found.
                      </td>
                    </tr>
                  ) : (
                    filteredProducts.map((p) => {
                      const isLow = p.stock <= p.lowStockThreshold;
                      return (
                        <tr key={p._id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              {p.imageUrl ? (
                                <img
                                  src={resolveMediaUrl(p.imageUrl)}
                                  alt={p.name}
                                  className="h-10 w-10 rounded-lg object-cover border border-slate-200"
                                />
                              ) : (
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-400">
                                  {p.name.slice(0, 2).toUpperCase()}
                                </div>
                              )}
                              <div>
                                <div className="font-semibold text-slate-900">{p.name}</div>
                                {!p.isAvailable && (
                                  <span className="text-[11px] font-medium text-rose-600">Disabled in Menu</span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-600">{p.category}</td>
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            {formatCurrency(p.price, currency)}
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => {
                                setStockModal(p);
                                setStockMode('add');
                                setStockQty('');
                              }}
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                                p.stock === 0
                                  ? 'bg-rose-100 text-rose-700'
                                  : isLow
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-700'
                              }`}
                            >
                              {isLow && <AlertTriangle className="h-3 w-3" />}
                              {p.stock} units
                            </button>
                          </td>
                          <td className="px-4 py-3 text-slate-500">{p.lowStockThreshold}</td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEdit(p)}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                title="Edit"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(p)}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                                title="Delete"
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
        </>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Change</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No stock transactions yet.
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx) => (
                    <tr key={tx._id}>
                      <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(tx.createdAt)}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{tx.productName}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          {tx.type}
                        </span>
                      </td>
                      <td
                        className={`px-4 py-3 font-bold ${
                          tx.quantityChange >= 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {tx.quantityChange >= 0 ? `+${tx.quantityChange}` : tx.quantityChange}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {tx.previousStock} → <span className="font-bold text-slate-900">{tx.newStock}</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">{tx.note || '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h2>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Product Name *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Category *</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {categoryOptions.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Price ({currency}) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="any"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Available Stock *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Low-Stock Alert *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={form.lowStockThreshold}
                    onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Barcode / QR Code (optional)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={form.barcode}
                    onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.preventDefault();
                    }}
                    placeholder="Scan or type barcode / QR"
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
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
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Product Image (optional)
                </label>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3.5 py-2.5 text-xs text-slate-600 hover:bg-slate-50">
                  <Upload className="h-4 w-4" />
                  <span>{imageFile ? imageFile.name : 'Choose JPG, PNG, or WebP image'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleImageSelect}
                  />
                </label>
                {imageStats && (
                  <p className="mt-1 text-[11px] font-medium text-emerald-700">{imageStats}</p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-orange-600 px-5 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Stock Update Modal */}
      {stockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Update Stock: {stockModal.name}</h3>
            <p className="text-xs text-slate-500">Current stock: {stockModal.stock}</p>

            <form onSubmit={handleQuickStockSubmit} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setStockMode('add')}
                  className={`rounded-xl py-2 text-xs font-semibold ${
                    stockMode === 'add' ? 'bg-slate-900 text-white' : 'border border-slate-300'
                  }`}
                >
                  Add / Subtract
                </button>
                <button
                  type="button"
                  onClick={() => setStockMode('set')}
                  className={`rounded-xl py-2 text-xs font-semibold ${
                    stockMode === 'set' ? 'bg-slate-900 text-white' : 'border border-slate-300'
                  }`}
                >
                  Set Exact Qty
                </button>
              </div>

              <input
                type="number"
                required
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
                placeholder={stockMode === 'add' ? 'e.g. 10 or -2' : 'e.g. 25'}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={stockNote}
                onChange={(e) => setStockNote(e.target.value)}
                placeholder="Note (optional)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStockModal(null)}
                  className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-semibold text-white"
                >
                  Update
                </button>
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
