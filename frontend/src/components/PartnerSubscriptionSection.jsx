import { useEffect, useState } from 'react';
import { CreditCard, PhoneCall } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { payWithRazorpay } from '../lib/razorpay';
import { useAuth } from '../context/AuthContext';

export default function PartnerSubscriptionSection() {
  const { setPartner } = useAuth();
  const [sub, setSub] = useState(null);
  const [supportContacts, setSupportContacts] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function load() {
    try {
      const res = await apiRequest('/subscriptions/my', { role: 'partner' });
      setSub(res.subscription);
      setSupportContacts(res.supportContacts || null);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handlePayCommission() {
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      const res = await payWithRazorpay({ type: 'commission' });
      if (res.partner) setPartner(res.partner);
      setSub(res.subscription);
      setMsg(res.message || 'Razorpay payment confirmed!');
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (!sub) return null;

  const isPkg = sub.billingMode === 'package';

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <CreditCard className="h-5 w-5 text-emerald-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Billing Plan: {sub.planName} ({sub.status})
            </h2>
            <p className="text-xs text-slate-500">
              {isPkg
                ? `${sub.daysLeft} day(s) remaining • Bills Used: ${sub.monthlyBillsUsed}/${sub.monthlyBillLimit || '∞'} • Staff Limit: ${sub.staffLimit || '∞'}`
                : sub.billingMode === 'per_bill'
                  ? `₹${sub.perBillFee || 1} Per Bill • Current Due: ₹${Number(sub.commissionDue || 0).toFixed(2)} • ${sub.daysLeft} day(s) remaining`
                  : `Per-Order Commission: ${sub.commissionPercentage}% • Current Due: ₹${Number(sub.commissionDue || 0).toFixed(2)} • ${sub.daysLeft} day(s) remaining`}
            </p>
          </div>
        </div>
        {!isPkg && Number(sub.commissionDue || 0) > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={handlePayCommission}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {busy ? 'Opening Razorpay...' : `Pay ₹${Number(sub.commissionDue || 0).toFixed(2)} via Razorpay`}
          </button>
        )}
      </div>

      {msg && <div className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{msg}</div>}
      {err && <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{err}</div>}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
        <span className="text-slate-600">
          Need to change or upgrade your billing plan? Contact your INMY Staff or INMY Manager:
        </span>
        <div className="flex flex-wrap gap-2">
          {supportContacts?.staff && (
            <a
              href={`tel:${supportContacts.staff.mobile}`}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-100"
            >
              <PhoneCall className="h-3.5 w-3.5 text-orange-600" /> Call Staff ({supportContacts.staff.name})
            </a>
          )}
          {supportContacts?.manager && (
            <a
              href={`tel:${supportContacts.manager.mobile}`}
              className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-1.5 font-semibold text-white hover:bg-violet-700"
            >
              <PhoneCall className="h-3.5 w-3.5" /> Call Manager ({supportContacts.manager.name})
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
