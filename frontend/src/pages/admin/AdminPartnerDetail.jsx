import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';

export default function AdminPartnerDetail() {
  const { id } = useParams();
  const [partner, setPartner] = useState(null);
  const [tab, setTab] = useState('bills'); // 'bills' | 'inventory' | 'menu' | 'reports'
  const [bills, setBills] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [menuData, setMenuData] = useState({ categories: [], products: [] });
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pctInput, setPctInput] = useState('2');
  const [billingMsg, setBillingMsg] = useState('');
  const [billingBusy, setBillingBusy] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const [pRes, bRes, iRes, mRes, rRes] = await Promise.all([
        apiRequest(`/admin/partners/${id}`, { role: 'admin' }),
        apiRequest(`/admin/partners/${id}/bills`, { role: 'admin' }),
        apiRequest(`/admin/partners/${id}/inventory`, { role: 'admin' }),
        apiRequest(`/admin/partners/${id}/menu`, { role: 'admin' }),
        apiRequest(`/admin/partners/${id}/reports`, { role: 'admin' }),
      ]);
      setPartner(pRes.partner);
      if (pRes.partner?.subscriptionState?.commissionPercentage !== undefined) {
        setPctInput(String(pRes.partner.subscriptionState.commissionPercentage || 2));
      }
      setBills(bRes.bills || []);
      setInventory(iRes.products || []);
      setMenuData({ categories: mRes.categories || [], products: mRes.products || [] });
      setReport(rRes);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [id]);

  async function handleBillingAction(body, successText) {
    setBillingBusy(true);
    setBillingMsg('');
    try {
      const res = await apiRequest(`/subscriptions/admin/partner/${id}`, {
        method: 'PUT',
        role: 'admin',
        body,
      });
      setPartner((prev) => ({
        ...prev,
        subscription: res.partner?.subscription || prev.subscription,
        subscriptionState: res.subscription,
      }));
      setBillingMsg(successText);
    } catch (err) {
      setBillingMsg(err.message);
    } finally {
      setBillingBusy(false);
    }
  }

  if (loading) return <div className="text-sm text-slate-500">Loading partner account...</div>;
  if (!partner) return <div className="text-sm text-rose-600">Partner not found.</div>;

  const currency = partner.settings?.currencySymbol || '₹';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/admin/partners"
            className="rounded-xl border border-slate-300 bg-white p-2 text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{partner.restaurantName}</h1>
            <p className="text-xs text-slate-500">
              {partner.ownerName} • @{partner.username} • {partner.mobile} • {partner.email}
            </p>
          </div>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            partner.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
          }`}
        >
          {partner.isActive ? 'Active Account' : 'Inactive Account'}
        </span>
      </div>

      {/* Quick Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Total Sales</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {formatCurrency(partner.totalSales, currency)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Total Bills</div>
          <div className="mt-1 text-xl font-bold text-slate-900">{partner.totalBills}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Products</div>
          <div className="mt-1 text-xl font-bold text-slate-900">{partner.productCount}</div>
        </div>
      </div>

      {/* Billing & Subscription Management */}
      {(() => {
        const sub = partner.subscriptionState || partner.subscription || {};
        const isPkg = (sub.billingMode || 'package') === 'package';
        return (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Billing Model: {isPkg ? `Monthly Package (${sub.planName || 'Basic'})` : `Percentage Per Order (${sub.commissionPercentage || 0}%)`}
                </h2>
                <p className="text-xs text-slate-500">
                  {isPkg
                    ? `Status: ${sub.status} • ${sub.daysLeft ?? 0} days left • Bills: ${sub.monthlyBillsUsed ?? 0}/${sub.monthlyBillLimit || '∞'} • Staff limit: ${sub.staffLimit || '∞'}`
                    : `Status: ${sub.status} • Pending Month-End Due: ₹${Number(sub.commissionDue || 0).toFixed(2)} • Total Collected: ₹${Number(sub.totalCommissionPaid || 0).toFixed(2)}`}
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  sub.isBlocked || sub.status === 'PAYMENT_REQUIRED'
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {sub.isBlocked || sub.status === 'PAYMENT_REQUIRED' ? 'LOCKED (Payment Required)' : 'ACTIVE'}
              </span>
            </div>

            {billingMsg && (
              <div className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                {billingMsg}
              </div>
            )}

            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-slate-700">Switch / Activate Monthly Package (30 Days)</div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { key: 'BASIC', label: 'Basic ₹999 (1500/2)' },
                    { key: 'PRO', label: 'Pro ₹1,499 (2250/5)' },
                    { key: 'PREMIUM', label: 'Premium ₹2,499 (3750/10)' },
                  ].map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      disabled={billingBusy}
                      onClick={() =>
                        handleBillingAction(
                          { action: 'SWITCH_TO_PACKAGE', packageKey: p.key, paid: true },
                          `Activated ${p.label} for 30 days.`
                        )
                      }
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-slate-700">Switch to Percentage / Manage Payment Lock</div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={pctInput}
                    onChange={(e) => setPctInput(e.target.value)}
                    className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    disabled={billingBusy}
                    onClick={() =>
                      handleBillingAction(
                        { action: 'SWITCH_TO_PERCENTAGE', commissionPercentage: Number(pctInput || 0) },
                        `Switched partner to ${pctInput}% per-order billing.`
                      )
                    }
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    Set {pctInput}% Per Order
                  </button>
                  <button
                    type="button"
                    disabled={billingBusy}
                    onClick={() =>
                      handleBillingAction(
                        { action: 'SWITCH_TO_PER_BILL', perBillFee: 1 },
                        'Switched partner to ₹1 Per Bill.'
                      )
                    }
                    className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                  >
                    Set ₹1 Per Bill
                  </button>
                  {!isPkg && (
                    <button
                      type="button"
                      disabled={billingBusy}
                      onClick={() =>
                        handleBillingAction(
                          { action: 'MARK_COMMISSION_PAID' },
                          'Commission marked as paid. Partner dashboard unlocked!'
                        )
                      }
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      Mark Paid &amp; Unlock
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={billingBusy}
                    onClick={() =>
                      handleBillingAction(
                        { action: 'REQUIRE_PAYMENT' },
                        'Partner dashboard locked until payment is completed.'
                      )
                    }
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                  >
                    Lock (Payment Due)
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { key: 'bills', label: 'Bills & Activity' },
          { key: 'inventory', label: 'Inventory' },
          { key: 'menu', label: 'Menu Items' },
          { key: 'reports', label: 'Sales Reports' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              tab === t.key
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'bills' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Invoice #</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bills.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">No bills yet.</td>
                </tr>
              ) : (
                bills.map((b) => (
                  <tr key={b._id}>
                    <td className="px-4 py-3 font-bold text-slate-900">{b.invoiceNumber}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(b.createdAt)}</td>
                    <td className="px-4 py-3">{b.customerMobile}</td>
                    <td className="px-4 py-3 text-xs">{b.paymentMethod}</td>
                    <td className="px-4 py-3 text-right font-bold">{formatCurrency(b.totalAmount, currency)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'inventory' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inventory.map((p) => (
                <tr key={p._id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{p.name}</td>
                  <td className="px-4 py-3 text-slate-600">{p.category}</td>
                  <td className="px-4 py-3">{formatCurrency(p.price, currency)}</td>
                  <td className="px-4 py-3 font-semibold">{p.stock}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'menu' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {menuData.categories.map((c) => (
              <span key={c._id} className="rounded-xl bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-800">
                {c.name}
              </span>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {menuData.products.map((p) => (
              <div key={p._id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3.5">
                <div>
                  <div className="text-xs text-slate-500">{p.category}</div>
                  <div className="font-bold text-slate-900">{p.name}</div>
                  <div className="text-sm font-semibold text-orange-600">{formatCurrency(p.price, currency)}</div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    p.isAvailable ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {p.isAvailable ? 'Enabled' : 'Disabled'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'reports' && report && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Today's Sales</div>
            <div className="mt-1 text-xl font-bold">{formatCurrency(report.summary.todaySales, currency)}</div>
            <div className="text-xs text-slate-500">{report.summary.todayBills} bills</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Yesterday's Sales</div>
            <div className="mt-1 text-xl font-bold">{formatCurrency(report.summary.yesterdaySales, currency)}</div>
            <div className="text-xs text-slate-500">{report.summary.yesterdayBills} bills</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Weekly Sales</div>
            <div className="mt-1 text-xl font-bold">{formatCurrency(report.summary.weeklySales, currency)}</div>
            <div className="text-xs text-slate-500">{report.summary.weeklyBills} bills</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Monthly Sales</div>
            <div className="mt-1 text-xl font-bold">{formatCurrency(report.summary.monthlySales, currency)}</div>
            <div className="text-xs text-slate-500">{report.summary.monthlyBills} bills</div>
          </div>
        </div>
      )}
    </div>
  );
}
