import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { exportToExcel, exportToPDF, formatCurrency } from '../../lib/exportUtils';

export default function MedicalReports() {
  const { partner } = useAuth();
  const currency = partner?.settings?.currencySymbol || '₹';
  const [report, setReport] = useState(null);

  useEffect(() => {
    apiRequest('/medical/reports', { role: 'partner' }).then(setReport);
  }, []);

  if (!report) return <div className="text-sm text-slate-500">Loading pharmacy reports...</div>;

  const s = report.summary || {};
  const medWise = report.medicineWiseSales || [];

  function handlePDF() {
    exportToPDF({
      title: `${partner?.restaurantName || 'Pharmacy'} - Sales & GST Report`,
      subtitle: `Generated on ${new Date().toLocaleString('en-IN')}`,
      summaryLines: [
        `Today Sales: ${formatCurrency(s.todaySales, currency)} (${s.todayBills} bills, GST ${formatCurrency(s.todayGst, currency)})`,
        `Weekly Sales: ${formatCurrency(s.weeklySales, currency)} (${s.weeklyBills} bills)`,
        `Monthly Sales: ${formatCurrency(s.monthlySales, currency)} (${s.monthlyBills} bills, GST ${formatCurrency(s.monthlyGst, currency)})`,
        `Stock Valuation (Purchase Cost): ${formatCurrency(s.stockValuation, currency)}`,
      ],
      columns: ['Medicine', 'Qty Sold', 'Revenue', 'GST Collected'],
      rows: medWise.map((m) => [
        m.medicineName,
        m.quantitySold,
        formatCurrency(m.revenue, currency),
        formatCurrency(m.gstCollected, currency),
      ]),
      filename: 'pharmacy-sales-report.pdf',
    });
  }

  function handleExcel() {
    exportToExcel(
      [
        {
          name: 'Summary',
          rows: [
            { Metric: "Today's Sales", Amount: s.todaySales, Bills: s.todayBills, GST: s.todayGst },
            { Metric: 'Weekly Sales', Amount: s.weeklySales, Bills: s.weeklyBills },
            { Metric: 'Monthly Sales', Amount: s.monthlySales, Bills: s.monthlyBills, GST: s.monthlyGst },
            { Metric: 'Stock Valuation', Amount: s.stockValuation },
          ],
        },
        {
          name: 'Medicine Sales',
          rows: medWise.map((m) => ({
            Medicine: m.medicineName,
            QuantitySold: m.quantitySold,
            Revenue: m.revenue,
            GST: m.gstCollected,
          })),
        },
      ],
      'pharmacy-sales-report.xlsx'
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Pharmacy Reports & GST</h1>
          <p className="text-sm text-slate-500">Sales, GST, stock valuation, and supplier purchase analytics</p>
        </div>
        <div className="flex gap-2">
          <button onClick={handlePDF} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold">
            <Download className="h-4 w-4" />
            Export PDF
          </button>
          <button onClick={handleExcel} className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white">
            <FileSpreadsheet className="h-4 w-4" />
            Export Excel
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border bg-white p-4">
          <div className="text-xs text-slate-500">Today's Sales</div>
          <div className="mt-1 text-xl font-bold">{formatCurrency(s.todaySales, currency)}</div>
          <div className="text-xs text-slate-500">{s.todayBills} bills • GST {formatCurrency(s.todayGst, currency)}</div>
        </div>
        <div className="rounded-2xl border bg-white p-4">
          <div className="text-xs text-slate-500">Weekly Sales</div>
          <div className="mt-1 text-xl font-bold">{formatCurrency(s.weeklySales, currency)}</div>
          <div className="text-xs text-slate-500">{s.weeklyBills} bills</div>
        </div>
        <div className="rounded-2xl border bg-white p-4">
          <div className="text-xs text-slate-500">Monthly Sales</div>
          <div className="mt-1 text-xl font-bold">{formatCurrency(s.monthlySales, currency)}</div>
          <div className="text-xs text-slate-500">GST {formatCurrency(s.monthlyGst, currency)}</div>
        </div>
        <div className="rounded-2xl border bg-white p-4">
          <div className="text-xs text-slate-500">Current Stock Valuation</div>
          <div className="mt-1 text-xl font-bold">{formatCurrency(s.stockValuation, currency)}</div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b px-5 py-3 font-bold text-sm">Top Selling Medicines</div>
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Medicine</th>
              <th className="px-4 py-3">Qty Sold</th>
              <th className="px-4 py-3">GST</th>
              <th className="px-4 py-3 text-right">Revenue</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {medWise.map((m) => (
              <tr key={m._id}>
                <td className="px-4 py-3 font-semibold">{m.medicineName}</td>
                <td className="px-4 py-3">{m.quantitySold}</td>
                <td className="px-4 py-3">{formatCurrency(m.gstCollected, currency)}</td>
                <td className="px-4 py-3 text-right font-bold">{formatCurrency(m.revenue, currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
