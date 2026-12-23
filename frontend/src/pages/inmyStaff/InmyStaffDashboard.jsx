import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, BadgeIndianRupee, PhoneCall, Server, Store, Wallet } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatCurrency } from '../../lib/exportUtils';

export default function InmyStaffDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/inmy-staff/dashboard', { role: 'inmy_staff' })
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-sm text-slate-500">Loading dashboard...</div>;
  if (!data) return null;

  const e = data.earnings;
  const ic = data.infraCosts || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Full Overview &amp; Profits — {data.staff?.name}</h1>
          <p className="text-sm text-slate-500">
            Your registered shops, server cost deductions, net profit, and {data.staff?.commissionPercentage ?? 10}% commission share
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {data.managerContact?.mobile && (
            <a
              href={`tel:${data.managerContact.mobile}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-50 px-4 py-2.5 text-sm font-semibold text-violet-900 hover:bg-violet-100"
            >
              <PhoneCall className="h-4 w-4" /> Call Manager ({data.managerContact.name})
            </a>
          )}
          {data.staff?.permissions?.createPartner && (
            <Link
              to="/inmy-staff/partners"
              className="rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
            >
              + Register New Shop
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>My Registered Shops</span>
            <Store className="h-4 w-4 text-orange-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {data.registeredShopsCount}
          </div>
          {e && (
            <div className="mt-1 text-[11px] text-slate-500">
              Package: {e.packageShopsCount} • Percentage: {e.percentageShopsCount}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Open Shop Issues</span>
            <AlertCircle className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{data.openIssuesCount}</div>
        </div>

        {e && (
          <>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Net Profit (After Infra)</span>
                <BadgeIndianRupee className="h-4 w-4 text-indigo-600" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-indigo-700">
                {formatCurrency(e.netIncome, '₹')}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">Gross: {formatCurrency(e.grossIncome, '₹')}</div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Your {e.commissionPercentage}% Profit Share</span>
                <Wallet className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-emerald-700">
                {formatCurrency(e.totalEarned, '₹')}
              </div>
              <div className="mt-1 text-[11px] text-orange-600 font-semibold">
                Pending Payout: {formatCurrency(e.pendingPayout, '₹')}
              </div>
            </div>
          </>
        )}
      </div>

      {e && (
        <>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Server className="h-4 w-4 text-indigo-600" />
              <span>
                Server &amp; Infrastructure Costs Deducted (₹{Number(e.infraCostPerShop || 0).toFixed(2)}/shop • Total: ₹{Number(e.totalInfraCost || 0).toFixed(2)})
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-5 text-xs">
              <div className="rounded-xl bg-slate-50 p-3"><div className="text-slate-500">Database</div><div className="font-bold">₹{Number(ic.databaseCost || 0).toFixed(2)}</div></div>
              <div className="rounded-xl bg-slate-50 p-3"><div className="text-slate-500">Server</div><div className="font-bold">₹{Number(ic.serverCost || 0).toFixed(2)}</div></div>
              <div className="rounded-xl bg-slate-50 p-3"><div className="text-slate-500">Admin Server</div><div className="font-bold">₹{Number(ic.adminServerCost || 0).toFixed(2)}</div></div>
              <div className="rounded-xl bg-slate-50 p-3"><div className="text-slate-500">Backend</div><div className="font-bold">₹{Number(ic.backendCost || 0).toFixed(2)}</div></div>
              <div className="rounded-xl bg-slate-50 p-3"><div className="text-slate-500">Hosting</div><div className="font-bold">₹{Number(ic.hostingCost || 0).toFixed(2)}</div></div>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3 text-sm font-bold text-slate-900">
              Per-Shop Profit &amp; Commission Overview
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Shop</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Gross Income</th>
                    <th className="px-4 py-3">Infra Deducted</th>
                    <th className="px-4 py-3">Net Profit</th>
                    <th className="px-4 py-3 text-right">Your {e.commissionPercentage}% Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {e.shopBreakdown.length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No shops registered yet.</td></tr>
                  ) : (
                    e.shopBreakdown.map((s) => (
                      <tr key={s.partnerId}>
                        <td className="px-4 py-3 font-bold text-slate-900">{s.shopName}</td>
                        <td className="px-4 py-3 capitalize">{s.billingMode}</td>
                        <td className="px-4 py-3">{formatCurrency(s.grossIncome, '₹')}</td>
                        <td className="px-4 py-3 text-rose-600">-{formatCurrency(s.infraDeducted, '₹')}</td>
                        <td className="px-4 py-3 font-semibold">{formatCurrency(s.netIncome, '₹')}</td>
                        <td className="px-4 py-3 text-right font-extrabold text-emerald-700">{formatCurrency(s.staffShare, '₹')}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
