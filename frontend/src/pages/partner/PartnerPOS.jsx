import { useCallback, useEffect, useMemo, useState } from 'react';
import { Minus, PauseCircle, Plus, Printer, QrCode, RefreshCw, Search, ShoppingCart, Trash2, Utensils, WifiOff } from 'lucide-react';
import { apiRequest, resolveMediaUrl } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../lib/exportUtils';
import ReceiptModal from '../../components/ReceiptModal';
import BarcodeScannerModal from '../../components/BarcodeScannerModal';
import { playScanBeep, useHidScanner } from '../../lib/scannerUtils';
import { getOfflineBills, queueOfflineBill, setOfflineBills } from '../../lib/offlineQueue';
import { printKotViaBrowser } from '../../lib/printer';

function makeIdempotencyKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `bill-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function PartnerPOS() {
  const { partner } = useAuth();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [discountType, setDiscountType] = useState('flat');
  const [discountValue, setDiscountValue] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [tableNumber, setTableNumber] = useState('Counter');
  const [paidAmount, setPaidAmount] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(makeIdempotencyKey);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [generatedResult, setGeneratedResult] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [syncingOffline, setSyncingOffline] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState(() => getOfflineBills(partner?._id));
  const heldStorageKey = `inmy_held_bills_${partner?._id || 'default'}`;
  const [heldBills, setHeldBills] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(`inmy_held_bills_${partner?._id || 'default'}`) || '[]');
    } catch {
      return [];
    }
  });

  const currency = partner?.settings?.currencySymbol || '₹';
  const taxRate = Number(partner?.settings?.taxRate || 0);

  async function loadCatalog() {
    try {
      const [prodRes, catRes] = await Promise.all([
        apiRequest('/partner/products', { role: 'partner' }),
        apiRequest('/partner/categories', { role: 'partner' }),
      ]);
      setProducts(prodRes.products || []);
      setCategories(catRes.categories || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCatalog();
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  function saveHeldBills(next) {
    setHeldBills(next);
    try {
      localStorage.setItem(heldStorageKey, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }

  function holdCurrentBill() {
    if (cart.length === 0) return;
    const entry = {
      id: `hold-${Date.now()}`,
      label: `${tableNumber}${customerMobile ? ` (${customerMobile})` : ''}`,
      tableNumber,
      cart,
      discountType,
      discountValue,
      customerMobile,
      paymentMethod,
      heldAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    saveHeldBills([entry, ...heldBills]);
    setCart([]);
    setDiscountValue('');
    setCustomerMobile('');
    setPaidAmount('');
    setIdempotencyKey(makeIdempotencyKey());
  }

  function resumeHeldBill(entry) {
    setCart(entry.cart || []);
    setTableNumber(entry.tableNumber || 'Counter');
    setDiscountType(entry.discountType || 'flat');
    setDiscountValue(entry.discountValue || '');
    setCustomerMobile(entry.customerMobile || '');
    setPaymentMethod(entry.paymentMethod || 'CASH');
    saveHeldBills(heldBills.filter((h) => h.id !== entry.id));
  }

  async function syncOfflineBills() {
    const queue = getOfflineBills(partner?._id);
    if (!queue.length) return;
    setSyncingOffline(true);
    const remaining = [];
    let syncedCount = 0;
    for (const item of queue) {
      try {
        await apiRequest('/partner/bills', {
          method: 'POST',
          role: 'partner',
          body: item.payload,
        });
        syncedCount += 1;
      } catch {
        remaining.push(item);
      }
    }
    setOfflineBills(partner?._id, remaining);
    setOfflineQueue(remaining);
    setSyncingOffline(false);
    if (syncedCount > 0) {
      setNotice(`Synced ${syncedCount} offline bill(s).`);
      await loadCatalog();
    }
  }

  const visibleProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.isAvailable || p.showInMenu === false) return false;
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [products, selectedCategory, search]);

  const cartMap = useMemo(() => new Map(cart.map((c) => [c.productId, c])), [cart]);

  function addToCart(product) {
    setError('');
    if (product.stock <= 0) {
      setError(`"${product.name}" is out of stock.`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product._id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          setError(`Only ${product.stock} units of "${product.name}" available.`);
          return prev;
        }
        return prev.map((i) =>
          i.productId === product._id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          productId: product._id,
          name: product.name,
          price: product.price,
          maxStock: product.stock,
          quantity: 1,
        },
      ];
    });
  }

  function updateQty(productId, delta) {
    setError('');
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const nextQty = item.quantity + delta;
          if (nextQty > item.maxStock) {
            setError(`Only ${item.maxStock} units of "${item.name}" available.`);
            return item;
          }
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  }

  function removeFromCart(productId) {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  }

  function clearCart() {
    setCart([]);
    setDiscountValue('');
    setCustomerMobile('');
    setError('');
    setIdempotencyKey(makeIdempotencyKey());
  }

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cart]
  );

  const discountAmount = useMemo(() => {
    const val = Math.max(0, Number(discountValue) || 0);
    if (discountType === 'percent') {
      return Math.min(subtotal, (subtotal * Math.min(val, 100)) / 100);
    }
    return Math.min(subtotal, val);
  }, [subtotal, discountType, discountValue]);

  const taxable = Math.max(0, subtotal - discountAmount);
  const taxAmount = (taxable * taxRate) / 100;
  const subInfo = partner?.subscriptionState || partner?.subscription || {};
  const isChargeMode = subInfo.billingMode === 'percentage' || subInfo.billingMode === 'per_bill';
  const orderPlatformCharge =
    cart.length === 0 || !isChargeMode
      ? 0
      : subInfo.billingMode === 'per_bill'
        ? Number(subInfo.perBillFee || 1)
        : Number((((taxable + taxAmount) * Number(subInfo.commissionPercentage || 0)) / 100).toFixed(2));
  const platformFeeCustomer = subInfo.feePayer === 'customer' ? orderPlatformCharge : 0;
  const finalTotal = Math.max(0, taxable + taxAmount + platformFeeCustomer);

  async function handleGenerateBill(e) {
    e.preventDefault();
    if (cart.length === 0) {
      setError('Please add at least one product to the cart.');
      return;
    }
    if (!customerMobile.trim()) {
      setError("Please enter customer's WhatsApp mobile number.");
      return;
    }

    setError('');
    setNotice('');
    setSubmitting(true);
    const paid = paidAmount === '' ? finalTotal : Math.max(0, Number(paidAmount) || 0);
    const billPayload = {
      customerMobile: customerMobile.trim(),
      tableNumber,
      paidAmount: paid,
      items: cart.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      discountType,
      discountValue: Number(discountValue) || 0,
      paymentMethod,
      idempotencyKey,
    };
    try {
      if (!isOnline) throw new TypeError('Offline');
      const res = await apiRequest('/partner/bills', {
        method: 'POST',
        role: 'partner',
        body: billPayload,
      });

      setGeneratedResult({
        bill: res.bill,
        lowStockWarnings: res.lowStockWarnings || [],
      });
      setPaidAmount('');
      clearCart();
      window.dispatchEvent(new Event('inmy:billing-updated'));
      await loadCatalog();
    } catch (err) {
      if (!isOnline || err instanceof TypeError || /failed to fetch|network/i.test(err.message || '')) {
        const next = queueOfflineBill(partner?._id, billPayload);
        setOfflineQueue(next);
        setPaidAmount('');
        clearCart();
        setNotice('Saved offline! Click "Sync Bills" when back online.');
      } else {
        setError(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const handleScannedItem = useCallback(
    (code) => {
      const q = String(code || '').trim().toLowerCase();
      if (!q) return;
      const match = products.find(
        (p) =>
          p.isAvailable &&
          ((p.barcode || '').toLowerCase() === q || p.name.toLowerCase() === q)
      );
      if (match) {
        addToCart(match);
        playScanBeep();
        setSearch('');
      } else {
        setSearch(code);
      }
    },
    [products]
  );

  useHidScanner(handleScannedItem, !scannerOpen && !generatedResult);

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      {/* Left: Product Grid */}
      <div className="flex-1 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">POS Billing</h1>
            {!isOnline && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">
                <WifiOff className="h-3.5 w-3.5" /> Offline Mode
              </span>
            )}
            {offlineQueue.length > 0 && (
              <button
                type="button"
                onClick={syncOfflineBills}
                disabled={!isOnline || syncingOffline}
                className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-3 py-1 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncingOffline ? 'animate-spin' : ''}`} />
                Sync {offlineQueue.length} Offline Bill(s)
              </button>
            )}
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <div className="relative flex-1 sm:w-72">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && search.trim()) {
                    e.preventDefault();
                    handleScannedItem(search.trim());
                  }
                }}
                placeholder="Search food or scan barcode..."
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-orange-500 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              title="Scan QR / Barcode (Optional)"
            >
              <QrCode className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              selectedCategory === 'All'
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            All Items
          </button>
          {categories
            .filter((c) => c.isActive !== false)
            .map((cat) => (
              <button
                key={cat._id}
                type="button"
                onClick={() => setSelectedCategory(cat.name)}
                className={`shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  selectedCategory === cat.name
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {cat.name}
              </button>
            ))}
        </div>

        {/* Products Grid */}
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading menu items...
          </div>
        ) : visibleProducts.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No available products match your filter.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {visibleProducts.map((product) => {
              const inCart = cartMap.get(product._id);
              const outOfStock = product.stock <= 0;
              const lowStock = !outOfStock && product.stock <= product.lowStockThreshold;
              return (
                <button
                  key={product._id}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => addToCart(product)}
                  className={`group relative flex flex-col justify-between rounded-2xl border p-3.5 text-left transition active:scale-[0.98] ${
                    outOfStock
                      ? 'cursor-not-allowed border-slate-200 bg-slate-100 opacity-60'
                      : inCart
                      ? 'border-orange-500 bg-orange-50/50 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-orange-400 hover:shadow-sm'
                  }`}
                >
                  <div>
                    {product.imageUrl ? (
                      <img
                        src={resolveMediaUrl(product.imageUrl)}
                        alt={product.name}
                        className="mb-2.5 h-24 w-full rounded-xl object-cover"
                      />
                    ) : (
                      <div className="mb-2.5 flex h-20 w-full items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                        <Utensils className="h-6 w-6" />
                      </div>
                    )}
                    <div className="text-[11px] font-medium text-slate-500">{product.category}</div>
                    <div className="mt-0.5 line-clamp-2 text-sm font-bold text-slate-900">
                      {product.name}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-base font-extrabold text-orange-600">
                      {formatCurrency(product.price, currency)}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        outOfStock
                          ? 'bg-rose-100 text-rose-700'
                          : lowStock
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {outOfStock ? 'Out' : `Stock: ${product.stock}`}
                    </span>
                  </div>

                  {inCart && (
                    <span className="absolute right-2.5 top-2.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-orange-600 px-1.5 text-xs font-bold text-white shadow">
                      {inCart.quantity}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: Cart & Checkout */}
      <form
        onSubmit={handleGenerateBill}
        className="w-full shrink-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:sticky lg:top-6 lg:w-96"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-orange-600" />
            <h2 className="text-base font-bold text-slate-900">Current Bill</h2>
          </div>
          <div className="flex items-center gap-2">
            {cart.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => printKotViaBrowser(cart, partner, tableNumber)}
                  title="Print Kitchen Order Ticket (KOT)"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Printer className="h-3 w-3" /> KOT
                </button>
                <button
                  type="button"
                  onClick={holdCurrentBill}
                  title="Hold / Park Bill"
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                >
                  <PauseCircle className="h-3 w-3" /> Hold
                </button>
                <button
                  type="button"
                  onClick={clearCart}
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  Clear
                </button>
              </>
            )}
          </div>
        </div>

        {heldBills.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5 rounded-xl bg-amber-50/70 p-2">
            <span className="text-[11px] font-bold text-amber-800">Held:</span>
            {heldBills.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => resumeHeldBill(h)}
                className="rounded-lg border border-amber-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
              >
                {h.label} ({h.cart?.length || 0}) • {h.heldAt}
              </button>
            ))}
          </div>
        )}

        {/* Cart Items */}
        <div className="my-3 max-h-64 space-y-2.5 overflow-y-auto pr-1">
          {cart.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Tap products on the left to add them to the bill.
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.productId}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 p-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-slate-900">{item.name}</div>
                  <div className="text-xs text-slate-500">
                    {formatCurrency(item.price, currency)} × {item.quantity} ={' '}
                    <span className="font-semibold text-slate-800">
                      {formatCurrency(item.price * item.quantity, currency)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateQty(item.productId, -1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-6 text-center text-sm font-bold">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateQty(item.productId, 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.productId)}
                    className="ml-1 rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Totals & Discount */}
        <div className="space-y-2.5 border-t border-slate-200 pt-3 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="font-semibold text-slate-900">{formatCurrency(subtotal, currency)}</span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600">Discount</span>
            <div className="flex items-center gap-1.5">
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                <option value="flat">{currency}</option>
                <option value="percent">%</option>
              </select>
              <input
                type="number"
                min="0"
                step="any"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                placeholder="0"
                className="w-20 rounded-lg border border-slate-300 px-2.5 py-1 text-right text-xs focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          {taxRate > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>Tax ({taxRate}%)</span>
              <span>{formatCurrency(taxAmount, currency)}</span>
            </div>
          )}

          {isChargeMode && orderPlatformCharge > 0 && (
            <div className={`flex justify-between text-xs font-semibold ${subInfo.feePayer === 'customer' ? 'text-indigo-700' : 'text-amber-700'}`}>
              <span>
                Platform Fee ({subInfo.billingMode === 'per_bill' ? `₹${subInfo.perBillFee || 1}/bill` : `${subInfo.commissionPercentage}%`})
                {subInfo.feePayer !== 'customer' && ' (Partner Pays)'}
              </span>
              <span>{subInfo.feePayer === 'customer' ? '+' : ''}{formatCurrency(orderPlatformCharge, currency)}</span>
            </div>
          )}

          <div className="flex items-center justify-between rounded-xl bg-slate-900 px-3.5 py-2.5 text-white">
            <span className="text-sm font-semibold">Final Total</span>
            <span className="text-lg font-extrabold">{formatCurrency(finalTotal, currency)}</span>
          </div>
        </div>

        {/* Customer Mobile, Table & Payment */}
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Table / Order</label>
              <select
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold focus:border-orange-500 focus:outline-none"
              >
                <option value="Counter">Counter / Parcel</option>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={`Table ${n}`}>
                    Table {n}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Paid (Khata)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                placeholder={finalTotal.toFixed(0)}
                className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>
          {paidAmount !== '' && Number(paidAmount) < finalTotal && (
            <div className="rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
              Credit / Udhaar Balance: {formatCurrency(Math.max(0, finalTotal - Number(paidAmount)), currency)}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Customer WhatsApp Mobile Number *
            </label>
            <input
              type="tel"
              required
              value={customerMobile}
              onChange={(e) => setCustomerMobile(e.target.value)}
              placeholder="e.g. 9876543210"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Payment Method</label>
            <div className="grid grid-cols-3 gap-2">
              {['CASH', 'UPI', 'CARD'].map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`rounded-xl py-2 text-xs font-bold transition ${
                    paymentMethod === method
                      ? 'bg-orange-600 text-white'
                      : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>
          </div>

          {notice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
              {notice}
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || cart.length === 0}
            className="w-full rounded-xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50 transition"
          >
            {submitting ? 'Generating Bill...' : 'Generate Bill'}
          </button>
        </div>
      </form>

      {generatedResult && (
        <ReceiptModal
          bill={generatedResult.bill}
          partner={partner}
          lowStockWarnings={generatedResult.lowStockWarnings}
          onClose={() => setGeneratedResult(null)}
          onBillUpdated={(updated) =>
            setGeneratedResult((prev) => (prev ? { ...prev, bill: updated } : prev))
          }
        />
      )}

      {scannerOpen && (
        <BarcodeScannerModal
          title="Scan Item QR / Barcode (Optional)"
          continuous
          onDetected={handleScannedItem}
          onClose={() => setScannerOpen(false)}
        />
      )}
    </div>
  );
}
