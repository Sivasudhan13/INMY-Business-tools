import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Boxes, FileText, IndianRupee, Receipt } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';

export default function PartnerDashboard() {
  const { partner } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const currency = partner?.settings?.currencySymbol || '₹';

  useEffect(() => {
    apiRequest('/partner/dashboard', { role: 'partner' })
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-sm text-slate-500">Loading dashboard...</div>;
  if (error) return <div className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</div>;

  const cards = [
    {
      label: "Today's Total Sales",
      value: formatCurrency(data?.todaySales, currency),
      icon: IndianRupee,
      tone: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: "Today's Total Bills",
      value: data?.todayBills ?? 0,
      icon: FileText,
      tone: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Total Products',
      value: data?.totalProducts ?? 0,
      icon: Boxes,
      tone: 'bg-violet-50 text-violet-600',
    },
    {
      label: 'Low Stock Products',
      value: data?.lowStockCount ?? 0,
      icon: AlertTriangle,
      tone: 'bg-amber-50 text-amber-600',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">Welcome back, {partner?.ownerName}</p>
        </div>
        <Link
          to="/partner/pos"
          className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-orange-700 transition"
        >
          <Receipt className="h-4 w-4" />
          Open POS Billing
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">{c.label}</span>
                <div className={`rounded-xl p-2 ${c.tone}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 text-2xl font-bold text-slate-900">{c.value}</div>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Bills */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Recent Bills</h2>
            <Link to="/partner/bills" className="text-xs font-semibold text-orange-600 hover:underline">
              View All
            </Link>
          </div>
          {data?.recentBills?.length ? (
            <div className="divide-y divide-slate-100">
              {data.recentBills.map((b) => (
                <div key={b._id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <div className="font-semibold text-slate-900">{b.invoiceNumber}</div>
                    <div className="text-xs text-slate-500">
                      {b.customerMobile} • {formatDateTime(b.createdAt)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-slate-900">
                      {formatCurrency(b.totalAmount, currency)}
                    </div>
                    <div className="text-[11px] text-slate-500">{b.paymentMethod}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No bills generated yet.</p>
          )}
        </div>

        {/* Low Stock Products */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Low Stock Products</h2>
            <Link to="/partner/inventory" className="text-xs font-semibold text-orange-600 hover:underline">
              Manage Stock
            </Link>
          </div>
          {data?.lowStockProducts?.length ? (
            <div className="divide-y divide-slate-100">
              {data.lowStockProducts.map((p) => (
                <div key={p._id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <div className="font-semibold text-slate-900">{p.name}</div>
                    <div className="text-xs text-slate-500">{p.category}</div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      p.stock === 0
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {p.stock === 0 ? 'Out of stock' : `${p.stock} left`}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">All products are sufficiently stocked.</p>
          )}
        </div>
      </div>
    </div>
  );
}
