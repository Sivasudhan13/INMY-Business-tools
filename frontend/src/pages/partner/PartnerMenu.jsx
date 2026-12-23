import { useEffect, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../lib/exportUtils';

export default function PartnerMenu() {
  const { partner } = useAuth();
  const currency = partner?.settings?.currencySymbol || '₹';

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState('All');
  const [error, setError] = useState('');

  // Quick add/edit menu item
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [itemForm, setItemForm] = useState({ name: '', category: 'Food', price: '', stock: '10' });

  async function loadMenu() {
    try {
      const [catRes, prodRes] = await Promise.all([
        apiRequest('/partner/categories', { role: 'partner' }),
        apiRequest('/partner/products', { role: 'partner' }),
      ]);
      setCategories(catRes.categories || []);
      setProducts(prodRes.products || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadMenu();
  }, []);

  async function handleAddCategory(e) {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    setError('');
    try {
      await apiRequest('/partner/categories', {
        method: 'POST',
        role: 'partner',
        body: { name: newCategoryName.trim() },
      });
      setNewCategoryName('');
      await loadMenu();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteCategory(cat) {
    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    try {
      await apiRequest(`/partner/categories/${cat._id}`, { method: 'DELETE', role: 'partner' });
      await loadMenu();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleToggleAvailability(product) {
    try {
      await apiRequest(`/partner/products/${product._id}/toggle`, {
        method: 'PATCH',
        role: 'partner',
      });
      await loadMenu();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveItem(e) {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        await apiRequest(`/partner/products/${editing._id}`, {
          method: 'PUT',
          role: 'partner',
          body: {
            name: itemForm.name,
            category: itemForm.category,
            price: Number(itemForm.price),
          },
        });
      } else {
        await apiRequest('/partner/products', {
          method: 'POST',
          role: 'partner',
          body: {
            name: itemForm.name,
            category: itemForm.category,
            price: Number(itemForm.price),
            stock: Number(itemForm.stock || 0),
          },
        });
      }
      setShowForm(false);
      setEditing(null);
      await loadMenu();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteProduct(product) {
    if (!window.confirm(`Delete "${product.name}"?`)) return;
    try {
      await apiRequest(`/partner/products/${product._id}`, { method: 'DELETE', role: 'partner' });
      await loadMenu();
    } catch (err) {
      setError(err.message);
    }
  }

  const filtered = products.filter((p) => {
    if (selectedCat !== 'All' && p.category !== selectedCat) return false;
    if (search.trim() && !p.name.toLowerCase().includes(search.trim().toLowerCase())) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Menu Management</h1>
          <p className="text-sm text-slate-500">
            Organize menu categories, prices, and availability (synced with Inventory)
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setItemForm({
              name: '',
              category: categories[0]?.name || 'Food',
              price: '',
              stock: '20',
            });
            setShowForm(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
        >
          <Plus className="h-4 w-4" />
          Add Menu Item
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Categories Section */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">Menu Categories</h2>
          <form onSubmit={handleAddCategory} className="flex gap-2">
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="New category name"
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Add Category
            </button>
          </form>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCat('All')}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
              selectedCat === 'All'
                ? 'bg-orange-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All ({products.length})
          </button>
          {categories.map((cat) => (
            <div
              key={cat._id}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                selectedCat === cat.name
                  ? 'bg-orange-600 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              <button type="button" onClick={() => setSelectedCat(cat.name)}>
                {cat.name}
              </button>
              <button
                type="button"
                onClick={() => handleDeleteCategory(cat)}
                className="opacity-70 hover:opacity-100"
                title="Delete category"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Search & Menu Items */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="mb-4 relative max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search menu items..."
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-orange-500 focus:outline-none"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <div
              key={p._id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-slate-500">{p.category}</div>
                <div className="truncate text-sm font-bold text-slate-900">{p.name}</div>
                <div className="mt-1 text-sm font-semibold text-orange-600">
                  {formatCurrency(p.price, currency)}
                  <span className="ml-2 text-xs font-normal text-slate-500">Stock: {p.stock}</span>
                </div>
              </div>

              <div className="flex flex-col items-end gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleAvailability(p)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    p.isAvailable
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {p.isAvailable ? 'Enabled' : 'Disabled'}
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(p);
                      setItemForm({
                        name: p.name,
                        category: p.category,
                        price: String(p.price),
                        stock: String(p.stock),
                      });
                      setShowForm(true);
                    }}
                    className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteProduct(p)}
                    className="rounded-lg p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">
              {editing ? 'Edit Menu Item' : 'Add Menu Item'}
            </h3>
            <form onSubmit={handleSaveItem} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Item Name *</label>
                <input
                  type="text"
                  required
                  value={itemForm.name}
                  onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Category *</label>
                <select
                  value={itemForm.category}
                  onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c._id} value={c.name}>{c.name}</option>
                  ))}
                  {categories.length === 0 && <option value="Food">Food</option>}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Price ({currency}) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="any"
                    value={itemForm.price}
                    onChange={(e) => setItemForm({ ...itemForm, price: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                {!editing && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Initial Stock</label>
                    <input
                      type="number"
                      min="0"
                      value={itemForm.stock}
                      onChange={(e) => setItemForm({ ...itemForm, stock: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white"
                >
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
