import { useCallback, useEffect, useMemo, useState } from 'react';
import { Barcode, Minus, PauseCircle, Plus, QrCode, RefreshCw, Search, ShoppingCart, Trash2, WifiOff } from 'lucide-react';
import { apiRequest, resolveMediaUrl } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../lib/exportUtils';
import { STORE_CONFIG } from '../../lib/businessConfig';
import ReceiptModal from '../../components/ReceiptModal';
import BarcodeScannerModal from '../../components/BarcodeScannerModal';
import { playScanBeep, useHidScanner } from '../../lib/scannerUtils';
import { getOfflineBills, queueOfflineBill, setOfflineBills } from '../../lib/offlineQueue';

function makeKey() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `bill-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function StorePOS({ businessType = 'retail' }) {
  const cfg = STORE_CONFIG[businessType] || STORE_CONFIG.retail;
  const { partner } = useAuth();
  const currency = partner?.settings?.currencySymbol || '₹';

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [discountType, setDiscountType] = useState('flat');
  const [discountValue, setDiscountValue] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [jobDetails, setJobDetails] = useState('');
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [paidAmount, setPaidAmount] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(makeKey);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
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

  async function loadCatalog() {
    const [prodRes, catRes] = await Promise.all([
      apiRequest('/partner/products', { role: 'partner' }),
      apiRequest('/partner/categories', { role: 'partner' }),
    ]);
    setProducts(prodRes.products || []);
    setCategories(catRes.categories || []);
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
      label: customerName.trim() || customerMobile.trim() || `Cart (${cart.length})`,
      cart,
      discountType,
      discountValue,
      customerName,
      customerMobile,
      jobDetails,
      paymentMethod,
      heldAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    saveHeldBills([entry, ...heldBills]);
    setCart([]);
    setDiscountValue('');
    setCustomerName('');
    setCustomerMobile('');
    setJobDetails('');
    setPaidAmount('');
    setIdempotencyKey(makeKey());
  }

  function resumeHeldBill(entry) {
    setCart(entry.cart || []);
    setDiscountType(entry.discountType || 'flat');
    setDiscountValue(entry.discountValue || '');
    setCustomerName(entry.customerName || '');
    setCustomerMobile(entry.customerMobile || '');
    setJobDetails(entry.jobDetails || '');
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
      if (!p.isAvailable) return false;
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !(p.barcode || '').toLowerCase().includes(q) &&
        !(p.sku || '').toLowerCase().includes(q) &&
        !p.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [products, selectedCategory, search]);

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
          setError(`Only ${product.stock} ${product.unit || 'pcs'} of "${product.name}" available.`);
          return prev;
        }
        return prev.map((i) => (i.productId === product._id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [
        ...prev,
        {
          productId: product._id,
          name: product.name,
          unit: product.unit || 'pcs',
          mrp: product.mrp || product.price,
          price: product.price,
          warranty: product.warranty || '',
          maxStock: product.stock,
          quantity: 1,
        },
      ];
    });
  }

  const handleScannedCode = useCallback(
    (code) => {
      const q = String(code || '').trim().toLowerCase();
      if (!q) return;
      const match = products.find(
        (p) =>
          p.isAvailable &&
          ((p.barcode || '').toLowerCase() === q ||
            (p.sku || '').toLowerCase() === q ||
            p.name.toLowerCase() === q)
      );
      if (match) {
        addToCart(match);
        playScanBeep();
        setSearch('');
      } else {
        setSearch(code);
        setError(`No product found for code "${code}".`);
      }
    },
    [products]
  );

  useHidScanner(handleScannedCode, !scannerOpen && !generatedResult);

  function handleSearchKeyDown(e) {
    if (e.key === 'Enter' && search.trim()) {
      e.preventDefault();
      handleScannedCode(search.trim());
    }
  }

  function addCustomService() {
    if (!customName.trim() || !customPrice) return;
    const key = `custom-${Date.now()}`;
    setCart((prev) => [
      ...prev,
      {
        productId: null,
        cartKey: key,
        name: customName.trim(),
        unit: 'service',
        mrp: Number(customPrice),
        price: Number(customPrice),
        warranty: '',
        maxStock: 999,
        quantity: 1,
      },
    ]);
    setCustomName('');
    setCustomPrice('');
  }

  function updateQty(cartKey, delta) {
    setCart((prev) =>
      prev
        .map((item) => {
          const itemKey = item.cartKey || item.productId;
          if (itemKey !== cartKey) return item;
          const next = item.quantity + delta;
          if (next > item.maxStock) {
            setError(`Only ${item.maxStock} available.`);
            return item;
          }
          return { ...item, quantity: next };
        })
        .filter((i) => i.quantity > 0)
    );
  }

  const subtotal = useMemo(() => cart.reduce((s, i) => s + i.price * i.quantity, 0), [cart]);
  const totalMrp = useMemo(() => cart.reduce((s, i) => s + (i.mrp || i.price) * i.quantity, 0), [cart]);
  const savings = Math.max(0, totalMrp - subtotal);

  const discountAmount = useMemo(() => {
    const val = Math.max(0, Number(discountValue) || 0);
    if (discountType === 'percent') return Math.min(subtotal, (subtotal * Math.min(val, 100)) / 100);
    return Math.min(subtotal, val);
  }, [subtotal, discountType, discountValue]);

  const baseTotal = Math.max(0, subtotal - discountAmount);
  const subInfo = partner?.subscriptionState || partner?.subscription || {};
  const isChargeMode = subInfo.billingMode === 'percentage' || subInfo.billingMode === 'per_bill';
  const orderPlatformCharge =
    cart.length === 0 || !isChargeMode
      ? 0
      : subInfo.billingMode === 'per_bill'
        ? Number(subInfo.perBillFee || 1)
        : Number(((baseTotal * Number(subInfo.commissionPercentage || 0)) / 100).toFixed(2));
  const platformFeeCustomer = subInfo.feePayer === 'customer' ? orderPlatformCharge : 0;
  const finalTotal = Math.max(0, baseTotal + platformFeeCustomer);

  async function handleGenerateBill(e) {
    e.preventDefault();
    if (cart.length === 0) return setError('Cart is empty.');
    if (!customerMobile.trim()) return setError('Customer mobile number is required.');
    setError('');
    setNotice('');
    setSubmitting(true);
    const paid = paidAmount === '' ? finalTotal : Math.max(0, Number(paidAmount) || 0);
    const billPayload = {
      customerName: customerName.trim(),
      customerMobile: customerMobile.trim(),
      jobDetails: jobDetails.trim(),
      paidAmount: paid,
      items: cart.map((i) =>
        i.productId
          ? { productId: i.productId, quantity: i.quantity }
          : { name: i.name, price: i.price, quantity: i.quantity }
      ),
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
      setGeneratedResult({ bill: res.bill, lowStockWarnings: res.lowStockWarnings || [] });
      setCart([]);
      setDiscountValue('');
      setCustomerName('');
      setCustomerMobile('');
      setJobDetails('');
      setPaidAmount('');
      setIdempotencyKey(makeKey());
      window.dispatchEvent(new Event('inmy:billing-updated'));
      await loadCatalog();
    } catch (err) {
      if (!isOnline || err instanceof TypeError || /failed to fetch|network/i.test(err.message || '')) {
        const next = queueOfflineBill(partner?._id, billPayload);
        setOfflineQueue(next);
        setCart([]);
        setDiscountValue('');
        setCustomerName('');
        setCustomerMobile('');
        setJobDetails('');
        setPaidAmount('');
        setIdempotencyKey(makeKey());
        setNotice('Saved offline! Click "Sync Bills" when back online.');
      } else {
        setError(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const cartMap = useMemo(() => new Map(cart.map((c) => [c.productId, c])), [cart]);

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      <div className="flex-1 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">{cfg.name} POS Billing</h1>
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
                  Sync {offlineQueue.length} Offline
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500">
              {cfg.showBarcode ? 'Scan barcode & press Enter, or tap items below' : 'Tap items below to add to bill'}
            </p>
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <div className="relative flex-1 sm:w-72">
              {cfg.showBarcode ? (
                <Barcode className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              ) : (
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              )}
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder={cfg.showBarcode ? 'Scan barcode, SKU, or search...' : 'Search item or service...'}
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              title="Scan QR / Barcode via Mobile Camera or Cable"
            >
              <QrCode className="h-4 w-4" />
              <span className="hidden sm:inline">Scan QR/Barcode</span>
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`shrink-0 rounded-xl px-4 py-2 text-xs font-semibold ${
              selectedCategory === 'All' ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat._id}
              type="button"
              onClick={() => setSelectedCategory(cat.name)}
              className={`shrink-0 rounded-xl px-4 py-2 text-xs font-semibold ${
                selectedCategory === cat.name ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-700'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {cfg.showCustomService && (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-violet-200 bg-violet-50/60 p-3">
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Custom service / repair (e.g. iPhone Screen Fix)"
              className="flex-1 min-w-[180px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <input
              type="number"
              min="0"
              step="any"
              value={customPrice}
              onChange={(e) => setCustomPrice(e.target.value)}
              placeholder={`Charge (${currency})`}
              className="w-28 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={addCustomService}
              className="rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-700"
            >
              + Add to Bill
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {visibleProducts.map((p) => {
            const inCart = cartMap.get(p._id);
            const outOfStock = p.stock <= 0;
            return (
              <button
                key={p._id}
                type="button"
                disabled={outOfStock}
                onClick={() => addToCart(p)}
                className={`relative flex flex-col justify-between rounded-2xl border p-3.5 text-left transition ${
                  outOfStock
                    ? 'cursor-not-allowed bg-slate-100 opacity-60'
                    : inCart
                    ? 'border-slate-900 bg-slate-50 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-400'
                }`}
              >
                <div>
                  {p.imageUrl && (
                    <img
                      src={resolveMediaUrl(p.imageUrl)}
                      alt={p.name}
                      className="mb-2.5 h-24 w-full rounded-xl object-cover"
                    />
                  )}
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>{p.category}</span>
                    <span className="font-mono">{p.unit || 'pcs'}</span>
                  </div>
                  <div className="mt-1 line-clamp-2 text-sm font-bold text-slate-900">{p.name}</div>
                  {cfg.showWarranty && p.warranty && (
                    <div className="mt-1 text-[10px] font-semibold text-sky-700">Warranty: {p.warranty}</div>
                  )}
                </div>

                <div className="mt-3 flex items-end justify-between">
                  <div>
                    <div className={`text-base font-extrabold ${cfg.accentText}`}>
                      {formatCurrency(p.price, currency)}
                    </div>
                    {cfg.showMrp && p.mrp > p.price && (
                      <div className="text-[10px] text-slate-400 line-through">
                        MRP {formatCurrency(p.mrp, currency)}
                      </div>
                    )}
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                    {outOfStock ? 'Out' : `Qty: ${p.stock}`}
                  </span>
                </div>

                {inCart && (
                  <span className="absolute right-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-slate-900 px-1.5 text-xs font-bold text-white">
                    {inCart.quantity}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cart */}
      <form
        onSubmit={handleGenerateBill}
        className="w-full shrink-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:sticky lg:top-6 lg:w-96"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <ShoppingCart className={`h-5 w-5 ${cfg.accentText}`} />
            <h2 className="text-base font-bold text-slate-900">Current Bill</h2>
          </div>
          {cart.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={holdCurrentBill}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
              >
                <PauseCircle className="h-3 w-3" /> Hold
              </button>
              <button type="button" onClick={() => setCart([])} className="text-xs font-semibold text-rose-600">
                Clear
              </button>
            </div>
          )}
        </div>

        {heldBills.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5 rounded-xl bg-amber-50/70 p-2">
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

        <div className="my-3 max-h-60 space-y-2 overflow-y-auto">
          {cart.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">Add items to start billing.</div>
          ) : (
            cart.map((item) => {
              const itemKey = item.cartKey || item.productId;
              return (
              <div key={itemKey} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-2.5">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold text-slate-900">{item.name}</div>
                  <div className="text-[11px] text-slate-500">
                    {formatCurrency(item.price, currency)} / {item.unit} × {item.quantity}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => updateQty(itemKey, -1)} className="h-6 w-6 rounded border bg-white flex items-center justify-center">
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="w-6 text-center text-xs font-bold">{item.quantity}</span>
                  <button type="button" onClick={() => updateQty(itemKey, 1)} className="h-6 w-6 rounded border bg-white flex items-center justify-center">
                    <Plus className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCart((p) => p.filter((x) => (x.cartKey || x.productId) !== itemKey))}
                    className="p-1 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              );
            })
          )}
        </div>

        <div className="space-y-2 border-t border-slate-200 pt-3 text-xs">
          {savings > 0 && (
            <div className="flex justify-between text-emerald-700 font-semibold">
              <span>MRP Savings</span>
              <span>{formatCurrency(savings, currency)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-slate-600">Subtotal</span>
            <span className="font-semibold">{formatCurrency(subtotal, currency)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600">Discount</span>
            <div className="flex gap-1">
              <select value={discountType} onChange={(e) => setDiscountType(e.target.value)} className="rounded border px-1.5 py-1">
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
                className="w-16 rounded border px-2 py-1 text-right"
              />
            </div>
          </div>
          {isChargeMode && orderPlatformCharge > 0 && (
            <div className={`flex justify-between font-semibold ${subInfo.feePayer === 'customer' ? 'text-indigo-700' : 'text-amber-700'}`}>
              <span>
                Platform Fee ({subInfo.billingMode === 'per_bill' ? `₹${subInfo.perBillFee || 1}/bill` : `${subInfo.commissionPercentage}%`})
                {subInfo.feePayer !== 'customer' && ' (Partner Pays)'}
              </span>
              <span>{subInfo.feePayer === 'customer' ? '+' : ''}{formatCurrency(orderPlatformCharge, currency)}</span>
            </div>
          )}
          <div className="flex justify-between rounded-xl bg-slate-900 px-3 py-2.5 text-sm font-bold text-white">
            <span>Final Total</span>
            <span>{formatCurrency(finalTotal, currency)}</span>
          </div>
        </div>

        <div className="mt-3 space-y-2.5">
          {cfg.showCustomService && (
            <>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Customer Name (optional)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={jobDetails}
                onChange={(e) => setJobDetails(e.target.value)}
                placeholder="Device / Job / Service Note (optional)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </>
          )}
          <input
            type="tel"
            required
            value={customerMobile}
            onChange={(e) => setCustomerMobile(e.target.value)}
            placeholder="Customer WhatsApp Mobile *"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
              Paid Amount (leave blank for full / enter less for Khata credit)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={paidAmount}
              onChange={(e) => setPaidAmount(e.target.value)}
              placeholder={`Full: ${finalTotal.toFixed(0)}`}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            {paidAmount !== '' && Number(paidAmount) < finalTotal && (
              <div className="mt-1 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                Credit / Udhaar Balance: {formatCurrency(Math.max(0, finalTotal - Number(paidAmount)), currency)}
              </div>
            )}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {['CASH', 'UPI', 'CARD'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPaymentMethod(m)}
                className={`rounded-lg py-1.5 text-xs font-bold ${
                  paymentMethod === m ? cfg.primaryBtn : 'border border-slate-300 text-slate-700'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {notice && <div className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{notice}</div>}
          {error && <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>}

          <button
            type="submit"
            disabled={submitting || cart.length === 0}
            className={`w-full rounded-xl py-3 text-sm font-bold disabled:opacity-50 ${cfg.primaryBtn}`}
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
        />
      )}

      {scannerOpen && (
        <BarcodeScannerModal
          title="Scan Product QR / Barcode to Bill"
          continuous
          onDetected={handleScannedCode}
          onClose={() => setScannerOpen(false)}
        />
      )}
    </div>
  );
}
