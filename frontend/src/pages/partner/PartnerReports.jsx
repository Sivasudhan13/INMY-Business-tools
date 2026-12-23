import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { exportToExcel, exportToPDF, formatCurrency } from '../../lib/exportUtils';

export default function PartnerReports() {
  const { partner } = useAuth();
  const currency = partner?.settings?.currencySymbol || '₹';

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/partner/reports', { role: 'partner' })
      .then(setReport)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-sm text-slate-500">Loading sales reports...</div>;

  const s = report?.summary || {};
  const best = report?.bestSellingProducts || [];
  const trend = report?.dailyTrend || [];
  const gstSlabs = report?.gstSlabs || [];

  function handleExportGstr1() {
    exportToExcel(
      [
        {
          name: 'GSTR-1 Tax Slabs',
          rows: gstSlabs.map((g) => ({
            'GST Rate (%)': g.gstRate,
            'Quantity Sold': g.qty,
            'Taxable Value': g.taxableValue,
            CGST: g.cgst,
            SGST: g.sgst,
            'Total GST': g.totalTax,
            'Gross Sales': g.grossSales,
          })),
        },
      ],
      'gstr1-tax-report.xlsx'
    );
  }

  function handleExportPDF() {
    exportToPDF({
      title: `${partner?.restaurantName || 'Restaurant'} - Sales Report`,
      subtitle: `Generated on ${new Date().toLocaleString('en-IN')}`,
      summaryLines: [
        `Today's Sales: ${formatCurrency(s.todaySales, currency)} (${s.todayBills} bills)`,
        `Yesterday's Sales: ${formatCurrency(s.yesterdaySales, currency)} (${s.yesterdayBills} bills)`,
        `Weekly Sales: ${formatCurrency(s.weeklySales, currency)} (${s.weeklyBills} bills)`,
        `Monthly Sales: ${formatCurrency(s.monthlySales, currency)} (${s.monthlyBills} bills)`,
        `Total All-Time Bills: ${s.totalBills} | Total Sales: ${formatCurrency(s.totalSales, currency)}`,
      ],
      columns: ['Product', 'Category', 'Qty Sold', 'Revenue'],
      rows: best.map((p) => [
        p.name,
        p.category || '-',
        p.quantitySold,
        formatCurrency(p.revenue, currency),
      ]),
      filename: 'partner-sales-report.pdf',
    });
  }

  function handleExportExcel() {
    exportToExcel(
      [
        {
          name: 'Summary',
          rows: [
            { Metric: "Today's Sales", Amount: s.todaySales, Bills: s.todayBills },
            { Metric: "Yesterday's Sales", Amount: s.yesterdaySales, Bills: s.yesterdayBills },
            { Metric: 'Weekly Sales', Amount: s.weeklySales, Bills: s.weeklyBills },
            { Metric: 'Monthly Sales', Amount: s.monthlySales, Bills: s.monthlyBills },
            { Metric: 'Total Sales', Amount: s.totalSales, Bills: s.totalBills },
          ],
        },
        {
          name: 'Best Selling Products',
          rows: best.map((p) => ({
            Product: p.name,
            Category: p.category || '-',
            QuantitySold: p.quantitySold,
            Revenue: p.revenue,
          })),
        },
      ],
      'partner-sales-report.xlsx'
    );
  }

  const cards = [
    { label: "Today's Sales", value: formatCurrency(s.todaySales, currency), sub: `${s.todayBills} bills` },
    { label: "Yesterday's Sales", value: formatCurrency(s.yesterdaySales, currency), sub: `${s.yesterdayBills} bills` },
    { label: 'Weekly Sales', value: formatCurrency(s.weeklySales, currency), sub: `${s.weeklyBills} bills` },
    { label: 'Monthly Sales', value: formatCurrency(s.monthlySales, currency), sub: `${s.monthlyBills} bills` },
    { label: 'Total Bills', value: s.totalBills, sub: formatCurrency(s.totalSales, currency) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sales Reports</h1>
          <p className="text-sm text-slate-500">Track revenue, billing volume, and best-selling items</p>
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
          <button
            type="button"
            onClick={handleExportGstr1}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <FileSpreadsheet className="h-4 w-4" />
            GSTR-1 Excel
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="text-xs font-medium text-slate-500">{c.label}</div>
            <div className="mt-2 text-xl font-bold text-slate-900">{c.value}</div>
            <div className="mt-0.5 text-xs text-slate-500">{c.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-4 text-base font-bold text-slate-900">7-Day Sales Trend</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="sales" fill="#ea580c" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-4 text-base font-bold text-slate-900">Best-Selling Products</h2>
          {best.length === 0 ? (
            <p className="text-sm text-slate-500">No sales data yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {best.map((p, idx) => (
                <div key={p._id || idx} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {idx + 1}. {p.name}
                    </div>
                    <div className="text-xs text-slate-500">{p.quantitySold} sold</div>
                  </div>
                  <div className="font-bold text-slate-900">{formatCurrency(p.revenue, currency)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
