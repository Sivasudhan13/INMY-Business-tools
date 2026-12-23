import { useEffect, useState } from 'react';
import { AlertTriangle, Bell, CheckCircle2, CreditCard, Lock, LogOut, PhoneCall, Sparkles } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { payWithRazorpay } from '../lib/razorpay';
import { useAuth } from '../context/AuthContext';

export default function SubscriptionGate({ children, onLogout }) {
  const { setPartner } = useAuth();
  const [sub, setSub] = useState(null);
  const [packages, setPackages] = useState([]);
  const [supportContacts, setSupportContacts] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [razorpayEnabled, setRazorpayEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    try {
      const [res, notifRes] = await Promise.all([
        apiRequest('/subscriptions/my', { role: 'partner' }),
        apiRequest('/subscriptions/notifications', { role: 'partner' }).catch(() => ({ notifications: [] })),
      ]);
      setSub(res.subscription);
      setPackages(res.packages || []);
      setSupportContacts(res.supportContacts || null);
      setRazorpayEnabled(Boolean(res.razorpayEnabled));
      setNotifications(notifRes.notifications || []);
    } catch {
      // If request fails, don't crash layout
    } finally {
      setLoading(false);
    }
  }

  async function refreshBillingOnly() {
    try {
      const res = await apiRequest('/subscriptions/my', { role: 'partner' });
      if (res?.subscription) setSub(res.subscription);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    load();
    window.addEventListener('inmy:billing-updated', refreshBillingOnly);
    return () => window.removeEventListener('inmy:billing-updated', refreshBillingOnly);
  }, []);

  async function handlePayPackage(pkg) {
    setBusy(true);
    setError('');
    try {
      const res = razorpayEnabled
        ? await payWithRazorpay({ type: 'package', packageId: pkg._id })
        : await apiRequest('/subscriptions/subscribe', {
            method: 'POST',
            role: 'partner',
            body: { packageId: pkg._id },
          });
      if (res.partner) setPartner(res.partner);
      setSub(res.subscription);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleFeePayer(nextFeePayer) {
    setBusy(true);
    try {
      const res = await apiRequest('/subscriptions/fee-payer', {
        method: 'PATCH',
        role: 'partner',
        body: { feePayer: nextFeePayer },
      });
      if (res.partner) setPartner(res.partner);
      if (res.subscription) setSub(res.subscription);
    } finally {
      setBusy(false);
    }
  }

  async function handlePayCommission() {
    setBusy(true);
    setError('');
    try {
      const res = razorpayEnabled
        ? await payWithRazorpay({ type: 'commission' })
        : await apiRequest('/subscriptions/pay-commission', {
            method: 'POST',
            role: 'partner',
          });
      if (res.partner) setPartner(res.partner);
      setSub(res.subscription);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-slate-500">
        Checking account billing status...
      </div>
    );
  }

  if (!sub || !sub.isBlocked) {
    return (
      <>
        {sub?.isDemoShowcase && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-900">
            <span className="font-bold">Customer Demo Showcase Mode — Free preview (No payment required)</span>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="rounded-lg bg-emerald-700 px-3 py-1 font-semibold text-white hover:bg-emerald-800"
              >
                Exit Demo
              </button>
            )}
          </div>
        )}
        {!sub?.isDemoShowcase && sub && (sub.billingMode === 'percentage' || sub.billingMode === 'per_bill') && (
          <div className="mb-4 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-orange-50 p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white">
                    {sub.billingMode === 'per_bill'
                      ? `₹${sub.perBillFee || 1} Per Bill`
                      : `Percentage (${sub.commissionPercentage}% per bill)`}
                  </span>
                  <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                    {sub.daysLeft ?? 0} day(s) remaining
                  </span>
                </div>
                <div className="text-xs text-slate-600">
                  Bills Generated: <strong className="text-slate-900">{sub.billedCount || 0}</strong> • Live Platform Charges Due:{' '}
                  <strong className="text-rose-700 text-sm">₹{Number(sub.commissionDue || 0).toFixed(2)}</strong>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleFeePayer('partner')}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      (sub.feePayer || 'partner') === 'partner'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Partner Pays
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleFeePayer('customer')}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      sub.feePayer === 'customer'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Add to Customer Bill
                  </button>
                </div>
                {Number(sub.commissionDue || 0) > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handlePayCommission}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    Pay ₹{Number(sub.commissionDue || 0).toFixed(2)} Now
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
        {(notifications.length > 0 || supportContacts?.staff || supportContacts?.manager) && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-violet-200 bg-violet-50/70 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-violet-900">
              {notifications[0] ? (
                <>
                  <Bell className="h-4 w-4 text-violet-600 shrink-0" />
                  <span>
                    <strong>{notifications[0].title}:</strong> {notifications[0].message}
                  </span>
                </>
              ) : (
                <span className="font-semibold">Need help? Contact your INMY support team:</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {supportContacts?.staff && (
                <a href={`tel:${supportContacts.staff.mobile}`} className="inline-flex items-center gap-1 rounded-lg bg-white border border-violet-200 px-2.5 py-1 font-semibold text-violet-800 hover:bg-violet-100">
                  <PhoneCall className="h-3 w-3" /> Staff: {supportContacts.staff.name}
                </a>
              )}
              {supportContacts?.manager && (
                <a href={`tel:${supportContacts.manager.mobile}`} className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1 font-semibold text-white hover:bg-violet-700">
                  <PhoneCall className="h-3 w-3" /> Manager: {supportContacts.manager.name}
                </a>
              )}
            </div>
          </div>
        )}
        {children}
      </>
    );
  }

  return (
    <div className="mx-auto max-w-4xl py-8 px-4">
      <div className="rounded-3xl border border-rose-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="rounded-2xl bg-rose-100 p-3 text-rose-600">
              <Lock className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">
                Payment Required to Use Partner Dashboard
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {sub.blockReason ||
                  'Please complete your payment to unlock and continue using the POS and Partner Dashboard.'}
              </p>
            </div>
          </div>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          )}
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        {(sub.billingMode === 'percentage' || sub.billingMode === 'per_bill') && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5" />
              <div>
                <div className="text-sm font-bold text-slate-900">
                  {sub.billingMode === 'per_bill'
                    ? `Month-End Per-Bill Charges Due (₹${sub.perBillFee || 1} per bill)`
                    : `Month-End Per-Order Commission Due (${sub.commissionPercentage}% per bill)`}
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  Pending Amount: <span className="font-extrabold text-slate-900">₹{Number(sub.commissionDue || 0).toFixed(2)}</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handlePayCommission}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <CreditCard className="h-4 w-4" />
              {busy ? 'Processing...' : `Pay ₹${Number(sub.commissionDue || 0).toFixed(2)} & Unlock`}
            </button>
          </div>
        )}

        <div className="space-y-3">
          <div className="text-sm font-bold text-slate-900">
            {sub.billingMode === 'percentage'
              ? 'Or switch to a Monthly Package (30 Days Validity):'
              : 'Choose a Monthly Package (30 Days Validity) to Activate:'}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {packages.map((pkg) => (
              <div
                key={pkg._id}
                className={`relative flex flex-col justify-between rounded-2xl border p-5 ${
                  pkg.isRecommended
                    ? 'border-emerald-500 bg-emerald-50/30 ring-1 ring-emerald-500'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  {pkg.isRecommended && (
                    <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                      <Sparkles className="h-3 w-3" /> Recommended
                    </span>
                  )}
                  <div className="text-base font-bold text-slate-900">{pkg.name}</div>
                  <div className="mt-1 text-2xl font-extrabold text-slate-900">
                    ₹{Number(pkg.price).toLocaleString('en-IN')}
                    <span className="text-xs font-normal text-slate-500"> / 30 days</span>
                  </div>
                  <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      <span>Monthly Bills: {Number(pkg.monthlyBillLimit || 0).toLocaleString('en-IN')}</span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      <span>Staff Logins: {pkg.staffLimit || 0}</span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      <span>All Software Features: Yes</span>
                    </li>
                  </ul>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handlePayPackage(pkg)}
                  className="mt-5 w-full rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {busy ? 'Activating...' : `Pay ₹${Number(pkg.price).toLocaleString('en-IN')} & Activate`}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
