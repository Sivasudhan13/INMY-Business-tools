import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  FileText,
  IndianRupee,
  Pill,
  Store,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/admin/overview', { role: 'admin' })
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-sm text-slate-500">Loading platform overview...</div>;
  if (error) return <div className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</div>;

  const s = data?.stats || {};

  const cards = [
    { label: 'Total Partners', value: s.totalPartners ?? 0, icon: Store, tone: 'bg-slate-100 text-slate-800' },
    { label: 'Restaurant Partners', value: s.restaurantPartners ?? 0, icon: UtensilsCrossed, tone: 'bg-orange-50 text-orange-600' },
    { label: 'Medical Store Partners', value: s.medicalPartners ?? 0, icon: Pill, tone: 'bg-teal-50 text-teal-600' },
    { label: 'Active / Inactive', value: `${s.activePartners ?? 0} / ${(s.inactivePartners ?? 0) + (s.suspendedPartners ?? 0)}`, icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600' },
    { label: 'Total Bills Generated', value: s.totalBills ?? 0, icon: FileText, tone: 'bg-blue-50 text-blue-600' },
    { label: 'Total Business Volume', value: formatCurrency(s.totalSales), icon: IndianRupee, tone: 'bg-violet-50 text-violet-600' },
    { label: "Today's Transactions", value: formatCurrency(s.todaySales), icon: IndianRupee, tone: 'bg-amber-50 text-amber-600' },
    { label: 'Monthly Sales', value: formatCurrency(s.monthlySales), icon: XCircle, tone: 'bg-indigo-50 text-indigo-600' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">INMY Multi-Business Overview</h1>
          <p className="text-sm text-slate-500">Centralized monitoring for Restaurant & Medical Store partners</p>
        </div>
        <Link
          to="/admin/partners"
          className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Manage Partners
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-4 text-base font-bold text-slate-900">14-Day Platform Sales</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.dailyChart || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="restaurantSales" name="Restaurant" stroke="#ea580c" fill="#fed7aa" />
                <Area type="monotone" dataKey="medicalSales" name="Medical Store" stroke="#0d9488" fill="#99f6e4" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-4 text-base font-bold text-slate-900">Business Category Analytics</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.categoryBreakdown || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="sales" name="Total Sales" fill="#0f172a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Partner & Admin Activity */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Recent Platform Activity</h2>
          <Link to="/admin/audit-logs" className="text-xs font-semibold text-orange-600 hover:underline">
            View Audit Logs
          </Link>
        </div>
        <div className="divide-y divide-slate-100 text-sm">
          {(data?.recentActivity || []).map((log) => (
            <div key={log._id} className="flex items-center justify-between py-2.5">
              <div>
                <span className="font-semibold text-slate-900">{log.actorName}</span>{' '}
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-mono text-slate-700">
                  {log.action}
                </span>
              </div>
              <span className="text-xs text-slate-500">{formatDateTime(log.createdAt)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
