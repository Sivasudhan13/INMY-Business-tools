import { useCallback, useEffect, useMemo, useState } from 'react';
import { Minus, Plus, QrCode, Search, ShieldAlert, ShoppingCart, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../lib/exportUtils';
import MedicalReceiptModal from '../../components/MedicalReceiptModal';
import BarcodeScannerModal from '../../components/BarcodeScannerModal';
import { playScanBeep, useHidScanner } from '../../lib/scannerUtils';

function makeKey() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `med-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export default function MedicalPOS() {
  const { partner } = useAuth();
  const currency = partner?.settings?.currencySymbol || '₹';

  const [medicines, setMedicines] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [prescriptionId, setPrescriptionId] = useState('');
  const [discountType, setDiscountType] = useState('flat');
  const [discountValue, setDiscountValue] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [idempotencyKey, setIdempotencyKey] = useState(makeKey);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [generatedSale, setGeneratedSale] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  async function loadPOS() {
    const [medRes, rxRes] = await Promise.all([
      apiRequest('/medical/medicines', { role: 'partner' }),
      apiRequest('/medical/prescriptions', { role: 'partner' }),
    ]);
    setMedicines(medRes.medicines || []);
    setPrescriptions((rxRes.prescriptions || []).filter((p) => p.status === 'VERIFIED'));
  }

  useEffect(() => {
    loadPOS();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return medicines.filter((m) => {
      if (m.status === 'inactive') return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        (m.genericName || '').toLowerCase().includes(q) ||
        (m.brandName || '').toLowerCase().includes(q) ||
        (m.barcode || '').toLowerCase().includes(q)
      );
    });
  }, [medicines, search]);

  function addBatchToCart(med, batch) {
    setError('');
    if (!batch || batch.availableQuantity <= 0) {
      setError(`No non-expired stock available for "${med.name}".`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.batchId === batch._id);
      if (existing) {
        if (existing.quantity >= batch.availableQuantity) {
          setError(`Max available in batch ${batch.batchNumber} is ${batch.availableQuantity}.`);
          return prev;
        }
        return prev.map((i) => (i.batchId === batch._id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [
        ...prev,
        {
          medicineId: med._id,
          batchId: batch._id,
          medicineName: med.name,
          batchNumber: batch.batchNumber,
          expiryDate: batch.expiryDate,
          mrp: batch.mrp,
          sellingPrice: batch.sellingPrice,
          gstRate: med.gstRate || 0,
          maxStock: batch.availableQuantity,
          prescriptionRequired: med.prescriptionRequired || ['H', 'H1', 'X'].includes(med.scheduleType),
          scheduleType: med.scheduleType,
          quantity: 1,
        },
      ];
    });
  }

  function updateQty(batchId, delta) {
    setCart((prev) =>
      prev
        .map((it) => {
          if (it.batchId !== batchId) return it;
          const next = it.quantity + delta;
          if (next > it.maxStock) {
            setError(`Only ${it.maxStock} units in batch ${it.batchNumber}.`);
            return it;
          }
          return { ...it, quantity: next };
        })
        .filter((it) => it.quantity > 0)
    );
  }

  const requiresRx = useMemo(() => cart.some((c) => c.prescriptionRequired), [cart]);
  const subtotal = useMemo(() => cart.reduce((s, i) => s + i.sellingPrice * i.quantity, 0), [cart]);
  const discountAmount = useMemo(() => {
    const v = Math.max(0, Number(discountValue) || 0);
    if (discountType === 'percent') return Math.min(subtotal, (subtotal * Math.min(v, 100)) / 100);
    return Math.min(subtotal, v);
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

  async function handleCheckout(e) {
    e.preventDefault();
    if (cart.length === 0) return setError('Cart is empty.');
    if (!customerMobile.trim()) return setError('Customer mobile number is required.');

    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/medical/sales', {
        method: 'POST',
        role: 'partner',
        body: {
          customerName: customerName.trim() || 'Walk-in Customer',
          customerMobile: customerMobile.trim(),
          prescriptionId: prescriptionId || null,
          items: cart.map((c) => ({
            medicineId: c.medicineId,
            batchId: c.batchId,
            quantity: c.quantity,
          })),
          discountType,
          discountValue: Number(discountValue) || 0,
          paymentMethod,
          idempotencyKey,
        },
      });
      setGeneratedSale(res.sale);
      setCart([]);
      window.dispatchEvent(new Event('inmy:billing-updated'));
      setDiscountValue('');
      setCustomerName('');
      setCustomerMobile('');
      setPrescriptionId('');
      setIdempotencyKey(makeKey());
      await loadPOS();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const handleScannedMed = useCallback(
    (code) => {
      const q = String(code || '').trim().toLowerCase();
      if (!q) return;
      const med = medicines.find(
        (m) =>
          m.status !== 'inactive' &&
          ((m.barcode || '').toLowerCase() === q || m.name.toLowerCase() === q)
      );
      if (med && med.batches?.[0]) {
        addBatchToCart(med, med.batches[0]);
        playScanBeep();
        setSearch('');
      } else if (med) {
        setError(`No valid non-expired batch for "${med.name}".`);
      } else {
        setSearch(code);
        setError(`No medicine found for code "${code}".`);
      }
    },
    [medicines]
  );

  useHidScanner(handleScannedMed, !scannerOpen && !generatedSale);

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      <div className="flex-1 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Medical POS Billing (FEFO)</h1>
            <p className="text-xs text-slate-500">Search by medicine name, brand, generic name, or barcode</p>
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
                    handleScannedMed(search.trim());
                  }
                }}
                placeholder="Scan barcode or search medicine..."
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <QrCode className="h-4 w-4" />
              <span className="hidden sm:inline">Scan</span>
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((med) => {
            const fefoBatch = med.batches?.[0]; // Earliest non-expired, non-blocked batch
            const isRx = med.prescriptionRequired || ['H', 'H1', 'X'].includes(med.scheduleType);
            return (
              <div
                key={med._id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-bold text-slate-900">{med.name}</div>
                    {isRx && (
                      <span className="shrink-0 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                        Rx {med.scheduleType !== 'NONE' ? `(${med.scheduleType})` : ''}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500">
                    {med.genericName} {med.packSize ? `• ${med.packSize}` : ''}
                  </div>
                </div>

                <div className="mt-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-teal-700 text-sm">
                      {formatCurrency(fefoBatch?.sellingPrice ?? med.sellingPrice, currency)}
                    </span>
                    <span className="text-slate-500">
                      Avail: <span className="font-semibold text-slate-900">{med.availableStock}</span>
                    </span>
                  </div>

                  {med.batches?.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {med.batches.map((b, idx) => (
                        <button
                          key={b._id}
                          type="button"
                          onClick={() => addBatchToCart(med, b)}
                          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                            idx === 0
                              ? 'bg-teal-600 text-white hover:bg-teal-700'
                              : 'border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          + {b.batchNumber} ({b.availableQuantity}) • Exp{' '}
                          {new Date(b.expiryDate).toLocaleDateString('en-IN', {
                            month: 'short',
                            year: '2-digit',
                          })}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-lg bg-slate-100 py-1.5 text-center text-xs font-medium text-slate-500">
                      No valid stock
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Cart */}
      <form
        onSubmit={handleCheckout}
        className="w-full shrink-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:sticky lg:top-6 lg:w-96"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-teal-600" />
            <h2 className="text-base font-bold text-slate-900">Pharmacy Cart</h2>
          </div>
          {cart.length > 0 && (
            <button type="button" onClick={() => setCart([])} className="text-xs font-semibold text-rose-600">
              Clear
            </button>
          )}
        </div>

        <div className="my-3 max-h-60 space-y-2 overflow-y-auto">
          {cart.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">Select a medicine batch to add.</div>
          ) : (
            cart.map((item) => (
              <div key={item.batchId} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-2.5">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold text-slate-900">{item.medicineName}</div>
                  <div className="text-[11px] text-slate-500">
                    Batch: {item.batchNumber} • {formatCurrency(item.sellingPrice, currency)}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => updateQty(item.batchId, -1)} className="h-6 w-6 rounded border bg-white flex items-center justify-center">
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="w-6 text-center text-xs font-bold">{item.quantity}</span>
                  <button type="button" onClick={() => updateQty(item.batchId, 1)} className="h-6 w-6 rounded border bg-white flex items-center justify-center">
                    <Plus className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCart((p) => p.filter((x) => x.batchId !== item.batchId))}
                    className="p-1 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {requiresRx && (
          <div className="mb-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-amber-900">
              <ShieldAlert className="h-4 w-4" />
              Prescription (Optional for Rx / Schedule H)
            </div>
            <select
              value={prescriptionId}
              onChange={(e) => setPrescriptionId(e.target.value)}
              className="mt-2 w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="">-- Skip or Select Verified Prescription (Optional) --</option>
              {prescriptions.map((rx) => (
                <option key={rx._id} value={rx._id}>
                  {rx.customerName} ({rx.customerMobile}) - Verified by {rx.verifiedBy}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-2 border-t border-slate-200 pt-3 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-600">Subtotal</span>
            <span className="font-semibold">{formatCurrency(subtotal, currency)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600">Discount</span>
            <div className="flex gap-1">
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value)}
                className="rounded border border-slate-300 px-1.5 py-1"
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
                className="w-16 rounded border border-slate-300 px-2 py-1 text-right"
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
            <span>Grand Total</span>
            <span>{formatCurrency(finalTotal, currency)}</span>
          </div>
        </div>

        <div className="mt-3 space-y-2.5">
          <input
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Customer Name (optional)"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
          <input
            type="tel"
            required
            value={customerMobile}
            onChange={(e) => setCustomerMobile(e.target.value)}
            placeholder="Customer Mobile Number *"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
          <div className="grid grid-cols-3 gap-1.5">
            {['CASH', 'UPI', 'CARD'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPaymentMethod(m)}
                className={`rounded-lg py-1.5 text-xs font-bold ${
                  paymentMethod === m ? 'bg-teal-600 text-white' : 'border border-slate-300 text-slate-700'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>
          )}

          <button
            type="submit"
            disabled={submitting || cart.length === 0}
            className="w-full rounded-xl bg-teal-600 py-3 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-50"
          >
            {submitting ? 'Generating Invoice...' : 'Generate Pharmacy Invoice'}
          </button>
        </div>
      </form>

      {generatedSale && (
        <MedicalReceiptModal
          sale={generatedSale}
          partner={partner}
          onClose={() => setGeneratedSale(null)}
        />
      )}

      {scannerOpen && (
        <BarcodeScannerModal
          title="Scan Medicine Barcode / QR (FEFO)"
          continuous
          onDetected={handleScannedMed}
          onClose={() => setScannerOpen(false)}
        />
      )}
    </div>
  );
}
