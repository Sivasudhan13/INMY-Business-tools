import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Boxes,
  FileText,
  IndianRupee,
  Pill,
  Receipt,
  Truck,
  Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';

export default function MedicalDashboard() {
  const { partner } = useAuth();
  const currency = partner?.settings?.currencySymbol || '₹';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/medical/dashboard', { role: 'partner' })
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-sm text-slate-500">Loading pharmacy dashboard...</div>;

  const s = data?.stats || {};
  const cards = [
    { label: "Today's Total Sales", value: formatCurrency(s.todaySales, currency), icon: IndianRupee, tone: 'bg-teal-50 text-teal-600' },
    { label: "Today's Total Bills", value: s.todayBills ?? 0, icon: FileText, tone: 'bg-blue-50 text-blue-600' },
    { label: 'Total Medicine Products', value: s.totalMedicines ?? 0, icon: Pill, tone: 'bg-indigo-50 text-indigo-600' },
    { label: 'Total Stock Quantity', value: s.totalStockQuantity ?? 0, icon: Boxes, tone: 'bg-emerald-50 text-emerald-600' },
    { label: 'Low Stock Medicines', value: s.lowStockCount ?? 0, icon: AlertTriangle, tone: 'bg-amber-50 text-amber-600' },
    { label: 'Near Expiry (30d)', value: s.nearExpiryCount ?? 0, icon: AlertTriangle, tone: 'bg-orange-50 text-orange-600' },
    { label: 'Expired Medicines', value: s.expiredCount ?? 0, icon: AlertTriangle, tone: 'bg-rose-50 text-rose-600' },
    { label: 'Total Customers', value: s.totalCustomers ?? 0, icon: Users, tone: 'bg-violet-50 text-violet-600' },
    { label: 'Total Suppliers', value: s.totalSuppliers ?? 0, icon: Truck, tone: 'bg-slate-100 text-slate-700' },
    { label: 'Outstanding Payments', value: formatCurrency(s.outstandingPayments, currency), icon: IndianRupee, tone: 'bg-rose-50 text-rose-600' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Pharmacy Dashboard</h1>
          <p className="text-sm text-slate-500">{partner?.restaurantName}</p>
        </div>
        <Link
          to="/medical/pos"
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
        >
          <Receipt className="h-4 w-4" />
          Open Medical POS
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">{c.label}</span>
                <div className={`rounded-xl p-2 ${c.tone}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2.5 text-xl font-bold text-slate-900">{c.value}</div>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-4 text-base font-bold text-slate-900">7-Day Pharmacy Sales</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.dailyTrend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="sales" fill="#0d9488" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Recent Pharmacy Bills</h2>
            <Link to="/medical/bills" className="text-xs font-semibold text-teal-600 hover:underline">
              View All
            </Link>
          </div>
          <div className="divide-y divide-slate-100 text-sm">
            {(data?.recentSales || []).map((sale) => (
              <div key={sale._id} className="flex items-center justify-between py-2.5">
                <div>
                  <div className="font-semibold text-slate-900">{sale.invoiceNumber}</div>
                  <div className="text-xs text-slate-500">
                    {sale.customerName} ({sale.customerMobile}) • {formatDateTime(sale.createdAt)}
                  </div>
                </div>
                <div className="font-bold text-slate-900">{formatCurrency(sale.totalAmount, currency)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
