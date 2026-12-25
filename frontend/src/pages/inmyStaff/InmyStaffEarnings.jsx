import { useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';
import PrivatePayoutsPanel from '../../components/PrivatePayoutsPanel';

export default function InmyStaffEarnings() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/inmy-staff/dashboard', { role: 'inmy_staff' })
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-sm text-slate-500">Loading earnings...</div>;
  const e = data?.earnings;
  if (!e) return <div className="text-sm text-slate-500">Earnings view is disabled for your account.</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Earnings &amp; Monthly Payouts</h1>
        <p className="text-sm text-slate-500">
          Your {e.commissionPercentage}% commission is calculated on net platform income after deducting infrastructure costs (₹{e.infraCostPerShop.toFixed(2)}/shop).
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3 text-sm font-bold text-slate-900">
          Per-Shop Commission Breakdown
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Shop</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3">Platform Income</th>
                <th className="px-4 py-3">Infra Deducted</th>
                <th className="px-4 py-3">Net Income</th>
                <th className="px-4 py-3 text-right">Your {e.commissionPercentage}%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {e.shopBreakdown.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No shops registered yet.</td></tr>
              ) : (
                e.shopBreakdown.map((s) => (
                  <tr key={s.partnerId}>
                    <td className="px-4 py-3 font-semibold text-slate-900">{s.shopName}</td>
                    <td className="px-4 py-3 text-xs capitalize">{s.billingMode}</td>
                    <td className="px-4 py-3">{formatCurrency(s.grossIncome, '₹')}</td>
                    <td className="px-4 py-3 text-rose-600">-{formatCurrency(s.infraDeducted, '₹')}</td>
                    <td className="px-4 py-3 font-semibold">{formatCurrency(s.netIncome, '₹')}</td>
                    <td className="px-4 py-3 text-right font-extrabold text-emerald-700">
                      {formatCurrency(s.staffShare, '₹')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900">Payout History</h2>
        {(data.payouts || []).length === 0 ? (
          <p className="text-xs text-slate-500">No payouts recorded yet.</p>
        ) : (
          <div className="space-y-2 text-xs">
            {data.payouts.map((p) => (
              <div key={p._id} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5">
                <div>
                  <span className="font-bold text-slate-900">{p.month}</span> • {formatDateTime(p.paidAt)}
                  {p.note && <span className="ml-2 text-slate-500">({p.note})</span>}
                </div>
                <span className="font-extrabold text-emerald-700">{formatCurrency(p.commissionAmount, '₹')}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <PrivatePayoutsPanel role="inmy_staff" />
    </div>
  );
}
