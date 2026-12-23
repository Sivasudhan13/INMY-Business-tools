import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { exportToExcel, exportToPDF, formatCurrency } from '../../lib/exportUtils';

export default function AdminReports() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/admin/reports', { role: 'admin' })
      .then(setReport)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-sm text-slate-500">Loading platform reports...</div>;

  const s = report?.summary || {};
  const partnerSales = report?.partnerWiseSales || [];

  function handleExportPDF() {
    exportToPDF({
      title: 'INMY Local Restaurant Bill - Platform Sales Report',
      subtitle: `Generated on ${new Date().toLocaleString('en-IN')}`,
      summaryLines: [
        `Daily Sales (Today): ${formatCurrency(s.dailySales)} (${s.dailyBills} bills)`,
        `Weekly Sales: ${formatCurrency(s.weeklySales)} (${s.weeklyBills} bills)`,
        `Monthly Sales: ${formatCurrency(s.monthlySales)} (${s.monthlyBills} bills)`,
        `Total Bills Generated: ${s.totalBills} | Total Sales: ${formatCurrency(s.totalSales)}`,
      ],
      columns: ['Restaurant', 'Owner', 'Status', 'Total Bills', 'Total Sales'],
      rows: partnerSales.map((p) => [
        p.restaurantName,
        p.ownerName,
        p.isActive ? 'Active' : 'Inactive',
        p.totalBills,
        formatCurrency(p.totalSales),
      ]),
      filename: 'inmy-admin-sales-report.pdf',
    });
  }

  function handleExportExcel() {
    exportToExcel(
      [
        {
          name: 'Platform Summary',
          rows: [
            { Period: 'Daily (Today)', Sales: s.dailySales, Bills: s.dailyBills },
            { Period: 'Weekly', Sales: s.weeklySales, Bills: s.weeklyBills },
            { Period: 'Monthly', Sales: s.monthlySales, Bills: s.monthlyBills },
            { Period: 'All-Time Total', Sales: s.totalSales, Bills: s.totalBills },
          ],
        },
        {
          name: 'Partner-wise Sales',
          rows: partnerSales.map((p) => ({
            Restaurant: p.restaurantName,
            Owner: p.ownerName,
            Status: p.isActive ? 'Active' : 'Inactive',
            TotalBills: p.totalBills,
            TotalSales: p.totalSales,
          })),
        },
      ],
      'inmy-admin-sales-report.xlsx'
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Reports Management</h1>
          <p className="text-sm text-slate-500">Daily, weekly, monthly, and partner-wise sales reports</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleExportPDF}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Export PDF
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export Excel
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-xs text-slate-500">Daily Sales (Today)</div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{formatCurrency(s.dailySales)}</div>
          <div className="text-xs text-slate-500">{s.dailyBills} bills</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-xs text-slate-500">Weekly Sales</div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{formatCurrency(s.weeklySales)}</div>
          <div className="text-xs text-slate-500">{s.weeklyBills} bills</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-xs text-slate-500">Monthly Sales</div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{formatCurrency(s.monthlySales)}</div>
          <div className="text-xs text-slate-500">{s.monthlyBills} bills</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-xs text-slate-500">Total Bills Generated</div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{s.totalBills}</div>
          <div className="text-xs text-slate-500">{formatCurrency(s.totalSales)} total</div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">Partner-wise Sales</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Restaurant</th>
                <th className="px-4 py-3">Owner</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Total Bills</th>
                <th className="px-4 py-3 text-right">Total Sales</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {partnerSales.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    No billing data yet.
                  </td>
                </tr>
              ) : (
                partnerSales.map((p) => (
                  <tr key={p.partnerId}>
                    <td className="px-4 py-3 font-bold text-slate-900">{p.restaurantName}</td>
                    <td className="px-4 py-3 text-slate-600">{p.ownerName}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          p.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {p.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3">{p.totalBills}</td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">
                      {formatCurrency(p.totalSales)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
