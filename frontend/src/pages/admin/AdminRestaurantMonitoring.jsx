import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, UtensilsCrossed } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatCurrency } from '../../lib/exportUtils';

export default function AdminRestaurantMonitoring() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/admin/monitoring/restaurant', { role: 'admin' })
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-sm text-slate-500">Loading restaurant monitoring...</div>;

  const s = data?.stats || {};
  const cards = [
    { label: 'Total Restaurants', value: s.totalRestaurants ?? 0 },
    { label: 'Active Restaurants', value: s.activeRestaurants ?? 0 },
    { label: 'Total Menu Products', value: s.totalMenuProducts ?? 0 },
    { label: 'Total Restaurant Bills', value: s.totalRestaurantBills ?? 0 },
    { label: 'Restaurant Sales Total', value: formatCurrency(s.restaurantSalesTotal) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-orange-100 p-2.5 text-orange-700">
          <UtensilsCrossed className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Restaurant Partner Monitoring</h1>
          <p className="text-sm text-slate-500">Overview of all restaurant partners, menus, and billing activity</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="text-xs font-medium text-slate-500">{c.label}</div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{c.value}</div>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">Registered Restaurant Partners</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Restaurant Name</th>
                <th className="px-4 py-3">FSSAI / Reg</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.partners || []).map((p) => (
                <tr key={p._id}>
                  <td className="px-4 py-3 font-bold text-slate-900">{p.restaurantName}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {p.restaurantDetails?.fssaiNumber || '-'}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{p.mobile} • {p.email}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        p.accountStatus === 'active'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {p.accountStatus || 'active'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/admin/partners/${p._id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
