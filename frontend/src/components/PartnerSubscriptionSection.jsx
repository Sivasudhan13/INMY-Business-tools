import { useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, Sparkles } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { payWithRazorpay } from '../lib/razorpay';
import { useAuth } from '../context/AuthContext';

export default function PartnerSubscriptionSection() {
  const { setPartner } = useAuth();
  const [sub, setSub] = useState(null);
  const [packages, setPackages] = useState([]);
  const [razorpayEnabled, setRazorpayEnabled] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function load() {
    try {
      const res = await apiRequest('/subscriptions/my', { role: 'partner' });
      setSub(res.subscription);
      setPackages(res.packages || []);
      setRazorpayEnabled(Boolean(res.razorpayEnabled));
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function subscribe(pkg) {
    setMsg('');
    setErr('');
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
      setMsg(res.message || `Activated ${pkg.name} for 30 days!`);
    } catch (e) {
      setErr(e.message);
    }
  }

  async function payCommission() {
    setMsg('');
    setErr('');
    try {
      const res = razorpayEnabled
        ? await payWithRazorpay({ type: 'commission' })
        : await apiRequest('/subscriptions/pay-commission', {
            method: 'POST',
            role: 'partner',
          });
      if (res.partner) setPartner(res.partner);
      setSub(res.subscription);
      setMsg(res.message || 'Commission paid successfully!');
    } catch (e) {
      setErr(e.message);
    }
  }

  if (!sub) return null;

  const isPercentage = sub.billingMode === 'percentage';

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-emerald-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Billing Plan: {sub.planName} ({sub.status})
            </h2>
            <p className="text-xs text-slate-500">
              {isPercentage
                ? `Per-Order Commission: ${sub.commissionPercentage}% • Current Due: ₹${Number(sub.commissionDue || 0).toFixed(2)} • Total Paid: ₹${Number(sub.totalCommissionPaid || 0).toFixed(2)}`
                : `${sub.daysLeft} day(s) remaining • Bills Used: ${sub.monthlyBillsUsed}/${sub.monthlyBillLimit || '∞'} • Staff Logins Limit: ${sub.staffLimit || '∞'}`}
            </p>
          </div>
        </div>
        {isPercentage && Number(sub.commissionDue || 0) > 0 && (
          <button
            type="button"
            onClick={payCommission}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            Pay ₹{Number(sub.commissionDue || 0).toFixed(2)} Due Now
          </button>
        )}
      </div>

      {msg && <div className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{msg}</div>}
      {err && <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{err}</div>}

      <div className="grid gap-3 sm:grid-cols-3">
        {packages.map((pkg) => {
          const isCurrent = !isPercentage && sub.planKey === pkg.key && sub.status === 'ACTIVE';
          return (
            <div
              key={pkg._id}
              className={`flex flex-col justify-between rounded-xl border p-4 ${
                isCurrent
                  ? 'border-emerald-500 bg-emerald-50/40'
                  : pkg.isRecommended
                    ? 'border-orange-300 bg-orange-50/20'
                    : 'border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-bold text-slate-900">{pkg.name}</div>
                  {pkg.isRecommended && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      <Sparkles className="h-2.5 w-2.5" /> Recommended
                    </span>
                  )}
                </div>
                <div className="mt-1 text-xl font-extrabold text-slate-900">
                  ₹{Number(pkg.price).toLocaleString('en-IN')}
                  <span className="text-xs font-normal text-slate-500"> / 30 days</span>
                </div>
                <ul className="mt-2 space-y-1 text-[11px] text-slate-600">
                  <li>Monthly Bills: <strong>{Number(pkg.monthlyBillLimit || 0).toLocaleString('en-IN')}</strong></li>
                  <li>Staff Logins: <strong>{pkg.staffLimit || 0}</strong></li>
                  <li>All Software Features: <strong>Yes</strong></li>
                </ul>
              </div>
              <button
                type="button"
                disabled={isCurrent}
                onClick={() => subscribe(pkg)}
                className={`mt-4 inline-flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold ${
                  isCurrent
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                {isCurrent ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Active Plan
                  </>
                ) : (
                  'Activate / Switch (30 Days)'
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
