import { useEffect, useState } from 'react';
import { BadgeIndianRupee, Server, Store, Users, Wallet } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatCurrency } from '../../lib/exportUtils';
import PrivatePayoutsPanel from '../../components/PrivatePayoutsPanel';

export default function InmyManagerDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/inmy-manager/dashboard', { role: 'inmy_manager' })
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-sm text-slate-500">Loading manager dashboard...</div>;
  if (!data) return null;

  const f = data.financials || {};
  const ic = f.infraCosts || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Welcome, {data.manager?.name}</h1>
        <p className="text-sm text-slate-500">
          Full financial overview: store income, server/infra costs, staff 10% payouts &amp; your {f.managerCommissionPercentage}% manager share
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>INMY Staff / Stores</span>
            <Users className="h-4 w-4 text-violet-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {f.staffCount || 0} Staff • {f.storesCount || 0} Stores
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Gross Platform Income</span>
            <Store className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{formatCurrency(f.grossIncome || 0, '₹')}</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Net Profit (After Server Costs)</span>
            <BadgeIndianRupee className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-indigo-700">{formatCurrency(f.netIncome || 0, '₹')}</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Your {f.managerCommissionPercentage}% Manager Share</span>
            <Wallet className="h-4 w-4 text-orange-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-orange-600">{formatCurrency(f.totalManagerEarned || 0, '₹')}</div>
          <div className="mt-1 text-[11px] text-slate-500">Pending: {formatCurrency(f.pendingPayout || 0, '₹')}</div>
        </div>
      </div>

      {/* Server & Infrastructure Cost Breakdown */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Server className="h-4 w-4 text-indigo-600" />
          <span>Server &amp; Infrastructure Costs Deducted (₹{Number(f.infraCostPerShop || 0).toFixed(2)}/shop • Total: ₹{Number(f.totalInfraCost || 0).toFixed(2)})</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-5 text-xs">
          <div className="rounded-xl bg-slate-50 p-3"><div className="text-slate-500">Database</div><div className="font-bold">₹{Number(ic.databaseCost || 0).toFixed(2)}</div></div>
          <div className="rounded-xl bg-slate-50 p-3"><div className="text-slate-500">Server</div><div className="font-bold">₹{Number(ic.serverCost || 0).toFixed(2)}</div></div>
          <div className="rounded-xl bg-slate-50 p-3"><div className="text-slate-500">Admin Server</div><div className="font-bold">₹{Number(ic.adminServerCost || 0).toFixed(2)}</div></div>
          <div className="rounded-xl bg-slate-50 p-3"><div className="text-slate-500">Backend</div><div className="font-bold">₹{Number(ic.backendCost || 0).toFixed(2)}</div></div>
          <div className="rounded-xl bg-slate-50 p-3"><div className="text-slate-500">Hosting</div><div className="font-bold">₹{Number(ic.hostingCost || 0).toFixed(2)}</div></div>
        </div>
      </div>

      {/* Store-by-store Financial Breakdown */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3 text-sm font-bold text-slate-900">
          Per-Store Profit, Staff 10% &amp; Manager 10% Breakdown
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Store</th>
                <th className="px-4 py-3">Staff</th>
                <th className="px-4 py-3">Reg Fee</th>
                <th className="px-4 py-3">Gross Income</th>
                <th className="px-4 py-3">Server Cost</th>
                <th className="px-4 py-3">Net Profit</th>
                <th className="px-4 py-3">Staff (10%)</th>
                <th className="px-4 py-3 text-right">Manager ({f.managerCommissionPercentage}%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(f.storeBreakdown || []).length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-500">No stores under your team yet.</td></tr>
              ) : (
                f.storeBreakdown.map((s) => (
                  <tr key={s.partnerId}>
                    <td className="px-4 py-3 font-bold text-slate-900">{s.shopName}</td>
                    <td className="px-4 py-3">{s.staffName}</td>
                    <td className="px-4 py-3">{formatCurrency(s.registrationFee, '₹')}</td>
                    <td className="px-4 py-3">{formatCurrency(s.grossIncome, '₹')}</td>
                    <td className="px-4 py-3 text-rose-600">-{formatCurrency(s.infraDeducted, '₹')}</td>
                    <td className="px-4 py-3 font-semibold">{formatCurrency(s.netIncome, '₹')}</td>
                    <td className="px-4 py-3 text-blue-700 font-semibold">{formatCurrency(s.staffShare, '₹')}</td>
                    <td className="px-4 py-3 text-right font-extrabold text-violet-700">{formatCurrency(s.managerShare, '₹')}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      <PrivatePayoutsPanel role="inmy_manager" />
    </div>
  );
}
