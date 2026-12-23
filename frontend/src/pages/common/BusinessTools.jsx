import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  Calculator,
  CheckSquare,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  FolderKanban,
  Headphones,
  Lock,
  MessageCircle,
  Pencil,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Target,
  Trash2,
  Truck,
  Unlock,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { exportToExcel, exportToPDF, formatCurrency } from '../../lib/exportUtils';
import { downloadSalaryReceiptPdf, downloadSalarySlipPdf } from '../../lib/invoicePdf';

const TABS = [
  { key: 'bi', label: 'Power BI Analytics', icon: BarChart3 },
  { key: 'crm', label: 'CRM & Pipeline', icon: Users },
  { key: 'erp', label: 'ERP Operations', icon: Truck },
  { key: 'hrms', label: 'Staff & HRMS', icon: UserCheck },
  { key: 'accounting', label: 'Accounting & Finance', icon: Calculator },
  { key: 'inventory', label: 'Inventory', icon: Boxes },
  { key: 'projects', label: 'Projects & Tasks', icon: FolderKanban },
  { key: 'helpdesk', label: 'Helpdesk & SLA', icon: Headphones },
];

const PIE_COLORS = ['#0f172a', '#0d9488', '#ea580c', '#6366f1', '#ec4899'];

function calcMonthsWorked(joinDate) {
  if (!joinDate) return '0 mos';
  const start = new Date(joinDate);
  const now = new Date();
  let months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  if (months < 0) months = 0;
  if (months >= 12) {
    const yrs = Math.floor(months / 12);
    const rem = months % 12;
    return `${months} mos (${yrs}y ${rem}m)`;
  }
  return `${months} mos`;
}

function getPresetDates(preset) {
  const to = new Date();
  const from = new Date();
  if (preset === 'today') {
    // same day
  } else if (preset === '7d') {
    from.setDate(to.getDate() - 6);
  } else if (preset === '30d') {
    from.setDate(to.getDate() - 29);
  } else if (preset === 'month') {
    from.setDate(1);
  }
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
}

export default function BusinessTools() {
  const { partner } = useAuth();
  const currency = partner?.settings?.currencySymbol || '₹';

  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('1234');
  const [pinError, setPinError] = useState('');
  const [verifying, setVerifying] = useState(false);

  const [tab, setTab] = useState('bi');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  // Power BI Slicers & Customizer
  const [datePreset, setDatePreset] = useState('30d');
  const [fromDate, setFromDate] = useState(() => getPresetDates('30d').from);
  const [toDate, setToDate] = useState(() => getPresetDates('30d').to);
  const [catFilter, setCatFilter] = useState('ALL');
  const [payFilter, setPayFilter] = useState('ALL');
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [widgets, setWidgets] = useState({
    trend: true,
    categories: true,
    payments: true,
    topItems: true,
    topCustomers: true,
  });
  const [editingTargets, setEditingTargets] = useState(false);
  const [targetForm, setTargetForm] = useState({ monthlyRevenueTarget: '100000', monthlyExpenseBudget: '40000' });

  // CRM, Staff, Finance, Projects, Tickets forms
  const [leadForm, setLeadForm] = useState({
    name: '',
    mobile: '',
    stage: 'NEW',
    estimatedValue: '',
    followUpDate: '',
    notes: '',
  });
  const [empForm, setEmpForm] = useState({
    name: '',
    role: '',
    department: 'Operations',
    mobile: '',
    salary: '',
    perDayPay: '0',
    leaveDeductionPerDay: '0',
    bonus: '0',
    deductions: '0',
    joinDate: new Date().toISOString().slice(0, 10),
    performanceScore: '90',
  });
  const [empError, setEmpError] = useState('');
  const [editingEmp, setEditingEmp] = useState(null);
  const [transferForm, setTransferForm] = useState({
    fromLocation: 'Main Store',
    toLocation: 'Godown / Branch 2',
    itemName: '',
    quantity: '1',
    note: '',
  });
  const [jobForm, setJobForm] = useState({
    customerName: '',
    customerMobile: '',
    deviceOrItem: '',
    issueDescription: '',
    estimatedCost: '',
  });
  const [payoutForm, setPayoutForm] = useState({
    employeeId: '',
    employeeName: '',
    role: '',
    mobile: '',
    monthLabel: new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
    amountPaid: '',
    paymentMethod: 'CASH',
    referenceNo: '',
    paidDate: new Date().toISOString().slice(0, 10),
    notes: '',
  });
  const [finForm, setFinForm] = useState({
    type: 'EXPENSE',
    category: 'Rent / Utilities',
    title: '',
    amount: '',
    gstAmount: '0',
    paymentMethod: 'CASH',
  });
  const [projForm, setProjForm] = useState({
    title: '',
    teamMembers: '',
    deadline: '',
    status: 'IN_PROGRESS',
    progress: '25',
  });
  const [taskInputs, setTaskInputs] = useState({});
  const [tktForm, setTktForm] = useState({
    customerName: '',
    customerMobile: '',
    subject: '',
    priority: 'MEDIUM',
    assignedTo: 'Support Team',
    slaHours: '24',
  });

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      if (catFilter !== 'ALL') params.set('category', catFilter);
      if (payFilter !== 'ALL') params.set('paymentMethod', payFilter);

      const res = await apiRequest(`/business-tools/overview?${params.toString()}`, { role: 'partner' });
      setData(res);
      if (res?.bi?.targets) {
        setTargetForm({
          monthlyRevenueTarget: String(res.bi.targets.monthlyRevenueTarget ?? 100000),
          monthlyExpenseBudget: String(res.bi.targets.monthlyExpenseBudget ?? 40000),
        });
      }
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, catFilter, payFilter]);

  useEffect(() => {
    if (unlocked) loadOverview();
  }, [unlocked, loadOverview]);

  async function handleUnlock(e) {
    e.preventDefault();
    setPinError('');
    setVerifying(true);
    try {
      await apiRequest('/business-tools/verify-pin', {
        method: 'POST',
        role: 'partner',
        body: { pin: pinInput.trim() },
      });
      setUnlocked(true);
    } catch (err) {
      setPinError(err.message);
    } finally {
      setVerifying(false);
    }
  }

  if (!unlocked) {
    return (
      <div className="flex min-h-[75vh] items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Business Tools &amp; Analytics</h1>
          <p className="mt-1 text-xs text-slate-500">
            Enter your 4-digit or 6-digit PIN to unlock Power BI Analytics, CRM, ERP, Staff/HRMS, Accounting, Projects &amp; Helpdesk.
          </p>

          {pinError && (
            <div className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{pinError}</div>
          )}

          <form onSubmit={handleUnlock} className="mt-5 space-y-3">
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              required
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
              placeholder="Enter 4 or 6 digit PIN"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-center font-mono text-lg tracking-[0.4em] focus:border-slate-900 focus:outline-none"
            />
            <button
              type="submit"
              disabled={verifying}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <Unlock className="h-4 w-4" />
              {verifying ? 'Verifying...' : 'Unlock Business Tools'}
            </button>
          </form>

          <p className="mt-4 text-[11px] text-slate-400">
            Default Demo PIN: <span className="font-mono font-semibold text-slate-600">1234</span> (Change anytime in Settings)
          </p>
        </div>
      </div>
    );
  }

  const bi = data?.bi || {};
  const revTarget = bi.targets?.monthlyRevenueTarget || 100000;
  const targetPct = revTarget > 0 ? Math.min(100, Math.round(((bi.totalIncome || 0) / revTarget) * 100)) : 0;

  function applyPreset(preset) {
    setDatePreset(preset);
    if (preset !== 'custom') {
      const range = getPresetDates(preset);
      setFromDate(range.from);
      setToDate(range.to);
    }
  }

  function exportBiPdf() {
    exportToPDF({
      title: `${partner?.restaurantName || 'Business'} - Power BI Report`,
      subtitle: `Period: ${fromDate} to ${toDate} | Category: ${catFilter} | Payment: ${payFilter}`,
      summaryLines: [
        `Total Revenue: ${formatCurrency(bi.totalIncome, currency)} (${bi.totalBills || 0} bills, AOV: ${formatCurrency(bi.avgOrderValue, currency)})`,
        `Expenses + Purchases: ${formatCurrency(bi.totalExpenses, currency)} | Net Profit: ${formatCurrency(bi.netProfit, currency)} (${bi.profitMargin || 0}%)`,
        `Stock Valuation: ${formatCurrency(bi.stockValuation, currency)} | Monthly Payroll: ${formatCurrency(bi.totalPayroll, currency)}`,
      ],
      columns: ['Date', 'Revenue', 'Bills'],
      rows: (bi.salesTrend || []).map((d) => [d.date, formatCurrency(d.revenue, currency), d.bills]),
      filename: 'power-bi-report.pdf',
    });
  }

  function exportBiExcel() {
    exportToExcel(
      [
        {
          name: 'BI Summary',
          rows: [
            { Metric: 'Total Revenue', Value: bi.totalIncome },
            { Metric: 'POS Bills', Value: bi.totalBills },
            { Metric: 'Avg Order Value', Value: bi.avgOrderValue },
            { Metric: 'Net Profit', Value: bi.netProfit },
            { Metric: 'Profit Margin %', Value: bi.profitMargin },
            { Metric: 'Monthly Payroll', Value: bi.totalPayroll },
          ],
        },
        {
          name: 'Category Breakdown',
          rows: bi.categoryBreakdown || [],
        },
        {
          name: 'Staff & Payroll',
          rows: (data?.employees || []).map((e) => ({
            Name: e.name,
            Role: e.role,
            Tenure: calcMonthsWorked(e.joinDate),
            BaseSalary: e.salary,
            Bonus: e.bonus || 0,
            Deductions: e.deductions || 0,
            NetPayable: (e.salary || 0) + (e.bonus || 0) - (e.deductions || 0),
            PresentDays: e.attendanceDays,
            Leaves: e.leavesTaken,
          })),
        },
      ],
      'business-analytics.xlsx'
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl bg-slate-900 p-2 text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Business Tools &amp; Power BI Studio</h1>
            <p className="text-xs text-slate-500">{partner?.restaurantName} — Private PIN-Protected Workspace</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportBiPdf}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            PDF
          </button>
          <button
            type="button"
            onClick={exportBiExcel}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Excel
          </button>
          <button
            type="button"
            onClick={() => setUnlocked(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Lock className="h-3.5 w-3.5" />
            Lock
          </button>
        </div>
      </div>

      {/* 8-Module Navigation */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                tab === t.key
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {loading && !data ? (
        <div className="text-sm text-slate-500">Loading analytics...</div>
      ) : (
        <>
          {/* 1. POWER BI STYLE ANALYTICS */}
          {tab === 'bi' && (
            <div className="space-y-5">
              {/* Slicers / Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <Filter className="h-4 w-4 text-slate-400" />
                  {[
                    { key: 'today', label: 'Today' },
                    { key: '7d', label: '7D' },
                    { key: '30d', label: '30D' },
                    { key: 'month', label: 'This Month' },
                  ].map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => applyPreset(p.key)}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                        datePreset === p.key ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => {
                      setDatePreset('custom');
                      setFromDate(e.target.value);
                    }}
                    className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                  />
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => {
                      setDatePreset('custom');
                      setToDate(e.target.value);
                    }}
                    className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                  />
                  <select
                    value={catFilter}
                    onChange={(e) => setCatFilter(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">All Categories</option>
                    {(bi.availableCategories || []).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <select
                    value={payFilter}
                    onChange={(e) => setPayFilter(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">All Payments</option>
                    <option value="CASH">CASH</option>
                    <option value="UPI">UPI</option>
                    <option value="CARD">CARD</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setShowCustomizer((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Customize View
                </button>
              </div>

              {showCustomizer && (
                <div className="flex flex-wrap gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-xs">
                  {[
                    { key: 'trend', label: 'Revenue Trend' },
                    { key: 'categories', label: 'Category Share' },
                    { key: 'payments', label: 'Payment Split' },
                    { key: 'topItems', label: 'Top Products/Services' },
                    { key: 'topCustomers', label: 'Top Customers' },
                  ].map((w) => (
                    <label key={w.key} className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={widgets[w.key]}
                        onChange={(e) => setWidgets((prev) => ({ ...prev, [w.key]: e.target.checked }))}
                      />
                      {w.label}
                    </label>
                  ))}
                </div>
              )}

              {/* Editable Revenue Goal Bar */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                    <Target className="h-4 w-4 text-orange-600" />
                    Revenue Goal: {formatCurrency(bi.totalIncome, currency)} / {formatCurrency(revTarget, currency)} ({targetPct}%)
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingTargets((v) => !v)}
                    className="text-xs font-semibold text-orange-600 hover:underline"
                  >
                    {editingTargets ? 'Cancel' : 'Edit Target'}
                  </button>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-orange-600 transition-all" style={{ width: `${targetPct}%` }} />
                </div>

                {editingTargets && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await apiRequest('/business-tools/targets', {
                        method: 'PUT',
                        role: 'partner',
                        body: {
                          monthlyRevenueTarget: Number(targetForm.monthlyRevenueTarget),
                          monthlyExpenseBudget: Number(targetForm.monthlyExpenseBudget),
                        },
                      });
                      setEditingTargets(false);
                      loadOverview();
                    }}
                    className="mt-3 flex flex-wrap items-center gap-2"
                  >
                    <input
                      type="number"
                      placeholder="Revenue Target"
                      value={targetForm.monthlyRevenueTarget}
                      onChange={(e) => setTargetForm({ ...targetForm, monthlyRevenueTarget: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      placeholder="Expense Budget"
                      value={targetForm.monthlyExpenseBudget}
                      onChange={(e) => setTargetForm({ ...targetForm, monthlyExpenseBudget: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    <button type="submit" className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white">
                      Save Goal
                    </button>
                  </form>
                )}
              </div>

              {/* KPI Strip */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {[
                  { label: 'Filtered Revenue', value: formatCurrency(bi.totalIncome, currency), sub: `${bi.totalBills || 0} bills` },
                  { label: 'Avg Order Value', value: formatCurrency(bi.avgOrderValue, currency), sub: 'Per invoice' },
                  { label: 'Net Profit', value: formatCurrency(bi.netProfit, currency), sub: `Margin: ${bi.profitMargin || 0}%` },
                  { label: 'Stock Valuation', value: formatCurrency(bi.stockValuation, currency), sub: `${bi.lowStockCount || 0} low stock` },
                  { label: 'Team Payroll', value: formatCurrency(bi.totalPayroll, currency), sub: `${bi.employeesCount || 0} staff (${bi.avgPerformance || 0}% perf)` },
                ].map((c) => (
                  <div key={c.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                    <div className="text-xs font-medium text-slate-500">{c.label}</div>
                    <div className="mt-1.5 text-xl font-bold text-slate-900">{c.value}</div>
                    <div className="mt-0.5 text-xs text-slate-500">{c.sub}</div>
                  </div>
                ))}
              </div>

              {/* Charts Grid */}
              <div className="grid gap-6 lg:grid-cols-2">
                {widgets.trend && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <h2 className="mb-3 text-sm font-bold text-slate-900">Revenue Trend</h2>
                    <div className="h-60">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={bi.salesTrend || []}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Area type="monotone" dataKey="revenue" stroke="#0f172a" fill="#cbd5e1" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {widgets.categories && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <h2 className="mb-3 text-sm font-bold text-slate-900">Category-wise Revenue</h2>
                    <div className="h-60">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={bi.categoryBreakdown || []}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="revenue" fill="#ea580c" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {widgets.payments && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <h2 className="mb-3 text-sm font-bold text-slate-900">Payment Method Split</h2>
                    <div className="h-60">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={bi.paymentBreakdown || []}
                            dataKey="revenue"
                            nameKey="method"
                            cx="50%"
                            cy="50%"
                            outerRadius={80}
                            label={(entry) => `${entry.method}: ${formatCurrency(entry.revenue, currency)}`}
                          >
                            {(bi.paymentBreakdown || []).map((_, idx) => (
                              <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {widgets.topItems && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <h2 className="mb-3 text-sm font-bold text-slate-900">Top Products / Services</h2>
                    <div className="h-60">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={bi.topItems || []} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis type="number" tick={{ fontSize: 11 }} />
                          <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 10 }} />
                          <Tooltip />
                          <Bar dataKey="revenue" fill="#0d9488" radius={[0, 6, 6, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </div>

              {widgets.topCustomers && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <h2 className="mb-3 text-sm font-bold text-slate-900">Top Customers by Spending</h2>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    {(bi.topCustomers || []).length === 0 ? (
                      <p className="text-xs text-slate-500">No customer spending data yet.</p>
                    ) : (
                      (bi.topCustomers || []).map((c) => (
                        <div key={c._id} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                          <div className="truncate text-xs font-bold text-slate-900">{c.name}</div>
                          <div className="text-[11px] text-slate-500">{c.mobile} • {c.totalVisits} visits</div>
                          <div className="mt-1 text-sm font-extrabold text-emerald-700">
                            {formatCurrency(c.totalSpent, currency)}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2. CRM & SALES PIPELINE */}
          {tab === 'crm' && (
            <div className="space-y-5">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiRequest('/business-tools/leads', {
                    method: 'POST',
                    role: 'partner',
                    body: {
                      ...leadForm,
                      estimatedValue: Number(leadForm.estimatedValue || 0),
                      followUpDate: leadForm.followUpDate || null,
                    },
                  });
                  setLeadForm({ name: '', mobile: '', stage: 'NEW', estimatedValue: '', followUpDate: '', notes: '' });
                  loadOverview();
                }}
                className="grid gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-6"
              >
                <input required placeholder="Lead / Client Name *" value={leadForm.name} onChange={(e) => setLeadForm({ ...leadForm, name: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                <input required placeholder="Mobile *" value={leadForm.mobile} onChange={(e) => setLeadForm({ ...leadForm, mobile: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                <select value={leadForm.stage} onChange={(e) => setLeadForm({ ...leadForm, stage: e.target.value })} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs">
                  {['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'WON', 'LOST'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <input type="number" placeholder={`Deal Value (${currency})`} value={leadForm.estimatedValue} onChange={(e) => setLeadForm({ ...leadForm, estimatedValue: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                <input type="date" title="Follow-up Date" value={leadForm.followUpDate} onChange={(e) => setLeadForm({ ...leadForm, followUpDate: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white">
                  <Plus className="h-3.5 w-3.5" /> Add Lead
                </button>
              </form>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Lead</th>
                      <th className="px-4 py-3">Follow-up</th>
                      <th className="px-4 py-3">Pipeline Stage</th>
                      <th className="px-4 py-3">Est. Value</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data?.leads || []).map((l) => (
                      <tr key={l._id}>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900">{l.name}</div>
                          <div className="text-xs text-slate-500">{l.mobile}</div>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-600">
                          {l.followUpDate ? new Date(l.followUpDate).toLocaleDateString('en-IN') : '-'}
                        </td>
                        <td className="px-4 py-2.5">
                          <select
                            value={l.stage}
                            onChange={async (e) => {
                              await apiRequest(`/business-tools/leads/${l._id}`, {
                                method: 'PUT',
                                role: 'partner',
                                body: { stage: e.target.value },
                              });
                              loadOverview();
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                          >
                            {['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'WON', 'LOST'].map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-2.5 font-bold">{formatCurrency(l.estimatedValue, currency)}</td>
                        <td className="px-4 py-2.5 text-right space-x-1">
                          <a
                            href={`https://wa.me/${String(l.mobile).replace(/\D/g, '')}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50"
                          >
                            <MessageCircle className="h-4 w-4" />
                          </a>
                          <button
                            onClick={async () => {
                              await apiRequest(`/business-tools/leads/${l._id}`, { method: 'DELETE', role: 'partner' });
                              loadOverview();
                            }}
                            className="p-1.5 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. ERP OPERATIONS */}
          {tab === 'erp' && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { title: 'Sales & POS Billing', val: formatCurrency(bi.posRevenue, currency), desc: `${bi.totalBills || 0} invoices generated` },
                { title: 'Inventory & Stock', val: `${bi.inventoryCount || 0} Items`, desc: `Valuation: ${formatCurrency(bi.stockValuation, currency)}` },
                { title: 'Vendors & Suppliers', val: `${bi.suppliersCount || 0} Vendors`, desc: 'Purchase orders & payables synced' },
                { title: 'Customers & CRM', val: `${bi.customersCount || 0} Customers`, desc: `${(data?.leads || []).length} pipeline leads` },
                { title: 'Staff & Payroll', val: `${bi.employeesCount || 0} Staff`, desc: `Net Payroll: ${formatCurrency(bi.totalPayroll, currency)}` },
                { title: 'Projects & Support', val: `${bi.activeProjects || 0} Projects`, desc: `${bi.openTickets || 0} open / ${bi.resolvedTickets || 0} resolved` },
              ].map((box) => (
                <div key={box.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="text-xs font-semibold uppercase text-slate-500">{box.title}</div>
                  <div className="mt-2 text-2xl font-bold text-slate-900">{box.val}</div>
                  <div className="mt-1 text-xs text-slate-600">{box.desc}</div>
                </div>
              ))}
            </div>
          )}

          {/* 4. STAFF & HRMS */}
          {tab === 'hrms' && (
            <div className="space-y-5">
              {empError && (
                <div className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
                  {empError}
                </div>
              )}

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setEmpError('');
                  await apiRequest('/business-tools/employees', {
                    method: 'POST',
                    role: 'partner',
                    body: {
                      ...empForm,
                      salary: Number(empForm.salary || 0),
                      perDayPay: Number(empForm.perDayPay || 0),
                      leaveDeductionPerDay: Number(empForm.leaveDeductionPerDay || 0),
                      bonus: Number(empForm.bonus || 0),
                      deductions: Number(empForm.deductions || 0),
                      performanceScore: Number(empForm.performanceScore || 85),
                    },
                  });
                  setEmpForm({
                    name: '',
                    role: '',
                    department: 'Operations',
                    mobile: '',
                    salary: '',
                    perDayPay: '0',
                    leaveDeductionPerDay: '0',
                    bonus: '0',
                    deductions: '0',
                    joinDate: new Date().toISOString().slice(0, 10),
                    performanceScore: '90',
                  });
                  loadOverview();
                }}
                className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
              >
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">Staff Name *</label>
                    <input required placeholder="Full Name" value={empForm.name} onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">Role / Designation *</label>
                    <input required placeholder="e.g. Cashier, Chef" value={empForm.role} onChange={(e) => setEmpForm({ ...empForm, role: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">Mobile Number</label>
                    <input placeholder="Phone" value={empForm.mobile} onChange={(e) => setEmpForm({ ...empForm, mobile: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">Join Date</label>
                    <input type="date" value={empForm.joinDate} onChange={(e) => setEmpForm({ ...empForm, joinDate: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">Monthly Base Salary ({currency})</label>
                    <input type="number" min="0" placeholder="e.g. 15000 (or 0)" value={empForm.salary} onChange={(e) => setEmpForm({ ...empForm, salary: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-emerald-700">Pay per Present Day ({currency})</label>
                    <input type="number" min="0" placeholder="Half day = 50%" value={empForm.perDayPay} onChange={(e) => setEmpForm({ ...empForm, perDayPay: e.target.value })} className="w-full rounded-xl border border-emerald-300 bg-emerald-50/30 px-3 py-2 text-xs" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-rose-700">Deduction per Leave Day ({currency})</label>
                    <input type="number" min="0" placeholder="e.g. 500" value={empForm.leaveDeductionPerDay} onChange={(e) => setEmpForm({ ...empForm, leaveDeductionPerDay: e.target.value })} className="w-full rounded-xl border border-rose-300 bg-rose-50/30 px-3 py-2 text-xs" />
                  </div>
                  <div className="flex items-end gap-2">
                    <div className="flex-1">
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">Bonus ({currency})</label>
                      <input type="number" min="0" placeholder="0" value={empForm.bonus} onChange={(e) => setEmpForm({ ...empForm, bonus: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                    </div>
                    <button type="submit" className="inline-flex h-[34px] items-center justify-center gap-1 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800">
                      <Plus className="h-3.5 w-3.5" /> Add
                    </button>
                  </div>
                </div>
              </form>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Staff Details</th>
                        <th className="px-4 py-3">Working Duration</th>
                        <th className="px-4 py-3">Salary Breakdown</th>
                        <th className="px-4 py-3">Attendance (1/Day)</th>
                        <th className="px-4 py-3 text-right">Mark Today / Edit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(data?.employees || []).map((emp) => {
                        const todayKey = new Date().toISOString().slice(0, 10);
                        const todayEntry = (emp.attendanceLog || []).find((a) => a.date === todayKey);
                        const presentPay =
                          (emp.attendanceDays || 0) * (emp.perDayPay || 0) +
                          (emp.halfDays || 0) * ((emp.perDayPay || 0) / 2);
                        const leaveDeduct = (emp.leavesTaken || 0) * (emp.leaveDeductionPerDay || 0);
                        const netSal = Math.max(
                          0,
                          (emp.salary || 0) +
                            (emp.bonus || 0) +
                            presentPay -
                            leaveDeduct -
                            (emp.deductions || 0)
                        );
                        const totalUnits = (emp.attendanceDays || 0) + (emp.halfDays || 0) * 0.5;
                        const totalDays = (emp.attendanceDays || 0) + (emp.halfDays || 0) + (emp.leavesTaken || 0);
                        const attPct = totalDays > 0 ? Math.round((totalUnits / totalDays) * 100) : 100;

                        async function markAttendance(action) {
                          setEmpError('');
                          try {
                            await apiRequest(`/business-tools/employees/${emp._id}/action`, {
                              method: 'PATCH',
                              role: 'partner',
                              body: { action, date: todayKey },
                            });
                            loadOverview();
                          } catch (err) {
                            setEmpError(err.message);
                          }
                        }

                        return (
                          <tr key={emp._id}>
                            <td className="px-4 py-3">
                              <div className="font-bold text-slate-900">{emp.name}</div>
                              <div className="text-xs text-slate-500">
                                {emp.role} • {emp.mobile || emp.department}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs">
                              <div className="font-semibold text-slate-800">{calcMonthsWorked(emp.joinDate)}</div>
                              <div className="text-slate-500">
                                Joined: {emp.joinDate ? new Date(emp.joinDate).toLocaleDateString('en-IN') : '-'}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs">
                              <div className="font-bold text-slate-900">Net: {formatCurrency(netSal, currency)}</div>
                              <div className="text-slate-500">
                                Base {formatCurrency(emp.salary, currency)}
                                {presentPay > 0 ? ` + ${formatCurrency(presentPay, currency)} (Days)` : ''}
                                {emp.bonus > 0 ? ` + ${formatCurrency(emp.bonus, currency)}` : ''}
                                {leaveDeduct > 0 ? ` - ${formatCurrency(leaveDeduct, currency)} (Leave)` : ''}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs">
                              <div className="font-semibold text-emerald-700">
                                {emp.attendanceDays || 0} P • {emp.halfDays || 0} HD •{' '}
                                <span className="text-rose-600">{emp.leavesTaken || 0} L</span> ({attPct}%)
                              </div>
                              {todayEntry && (
                                <span className="mt-1 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                                  Today: {todayEntry.status}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                              <button
                                type="button"
                                disabled={!!todayEntry}
                                onClick={() => markAttendance('present')}
                                className="rounded-lg bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 disabled:opacity-40"
                              >
                                Present
                              </button>
                              <button
                                type="button"
                                disabled={!!todayEntry}
                                onClick={() => markAttendance('half_day')}
                                className="rounded-lg bg-sky-50 px-2 py-1 text-xs font-semibold text-sky-700 disabled:opacity-40"
                              >
                                Half Day
                              </button>
                              <button
                                type="button"
                                disabled={!!todayEntry}
                                onClick={() => markAttendance('leave')}
                                className="rounded-lg bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700 disabled:opacity-40"
                              >
                                Leave
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  downloadSalarySlipPdf(emp, partner, calcMonthsWorked(emp.joinDate), currency)
                                }
                                title="Download Salary Slip PDF"
                                className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                              >
                                <FileText className="h-3 w-3" /> Slip
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPayoutForm((prev) => ({
                                    ...prev,
                                    employeeId: emp._id,
                                    employeeName: emp.name,
                                    role: emp.role || '',
                                    mobile: emp.mobile || '',
                                    amountPaid: String(netSal),
                                  }));
                                  document.getElementById('salary-payout-section')?.scrollIntoView({ behavior: 'smooth' });
                                }}
                                title="Record Salary Paid & Save Receipt"
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                              >
                                Paid
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingEmp({
                                    ...emp,
                                    joinDate: emp.joinDate ? String(emp.joinDate).slice(0, 10) : '',
                                  })
                                }
                                className="p-1 text-slate-500 hover:text-slate-900"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiRequest(`/business-tools/employees/${emp._id}`, { method: 'DELETE', role: 'partner' });
                                  loadOverview();
                                }}
                                className="p-1 text-slate-400 hover:text-rose-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Salary Payouts & Paid Receipts */}
              <div id="salary-payout-section" className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Salary Payouts &amp; Paid Receipts</h3>
                  <p className="text-xs text-slate-500">Store salary payment details, UTR / reference numbers &amp; download official paid receipts</p>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await apiRequest('/business-tools/salary-payouts', {
                      method: 'POST',
                      role: 'partner',
                      body: {
                        ...payoutForm,
                        amountPaid: Number(payoutForm.amountPaid || 0),
                      },
                    });
                    setPayoutForm((prev) => ({
                      ...prev,
                      employeeId: '',
                      employeeName: '',
                      role: '',
                      mobile: '',
                      amountPaid: '',
                      referenceNo: '',
                      notes: '',
                    }));
                    loadOverview();
                  }}
                  className="grid gap-2.5 sm:grid-cols-4"
                >
                  <select
                    value={payoutForm.employeeId}
                    onChange={(e) => {
                      const emp = (data?.employees || []).find((x) => x._id === e.target.value);
                      if (emp) {
                        const pPay =
                          (emp.attendanceDays || 0) * (emp.perDayPay || 0) +
                          (emp.halfDays || 0) * ((emp.perDayPay || 0) / 2);
                        const lDed = (emp.leavesTaken || 0) * (emp.leaveDeductionPerDay || 0);
                        const net = Math.max(0, (emp.salary || 0) + (emp.bonus || 0) + pPay - lDed - (emp.deductions || 0));
                        setPayoutForm((prev) => ({
                          ...prev,
                          employeeId: emp._id,
                          employeeName: emp.name,
                          role: emp.role || '',
                          mobile: emp.mobile || '',
                          amountPaid: String(net),
                        }));
                      } else {
                        setPayoutForm((prev) => ({ ...prev, employeeId: '', employeeName: '', role: '', mobile: '' }));
                      }
                    }}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">Select Staff (or type below)</option>
                    {(data?.employees || []).map((emp) => (
                      <option key={emp._id} value={emp._id}>
                        {emp.name} ({emp.role})
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    placeholder="Employee Name *"
                    value={payoutForm.employeeName}
                    onChange={(e) => setPayoutForm({ ...payoutForm, employeeName: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    required
                    placeholder="Salary Month (e.g. Dec 2026) *"
                    value={payoutForm.monthLabel}
                    onChange={(e) => setPayoutForm({ ...payoutForm, monthLabel: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    placeholder={`Amount Paid (${currency}) *`}
                    value={payoutForm.amountPaid}
                    onChange={(e) => setPayoutForm({ ...payoutForm, amountPaid: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                  <select
                    value={payoutForm.paymentMethod}
                    onChange={(e) => setPayoutForm({ ...payoutForm, paymentMethod: e.target.value })}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="CASH">CASH</option>
                    <option value="UPI">UPI</option>
                    <option value="BANK">BANK TRANSFER</option>
                    <option value="CARD">CARD</option>
                  </select>
                  <input
                    placeholder="Ref / UTR / Transaction No"
                    value={payoutForm.referenceNo}
                    onChange={(e) => setPayoutForm({ ...payoutForm, referenceNo: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    type="date"
                    value={payoutForm.paidDate}
                    onChange={(e) => setPayoutForm({ ...payoutForm, paidDate: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <Plus className="h-3.5 w-3.5" /> Save Paid Receipt
                  </button>
                </form>

                {(data?.salaryPayouts || []).length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b bg-slate-50 text-slate-500 uppercase">
                        <tr>
                          <th className="px-3 py-2">Receipt #</th>
                          <th className="px-3 py-2">Paid Date</th>
                          <th className="px-3 py-2">Employee</th>
                          <th className="px-3 py-2">Month</th>
                          <th className="px-3 py-2">Method / Ref</th>
                          <th className="px-3 py-2">Amount Paid</th>
                          <th className="px-3 py-2 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(data?.salaryPayouts || []).map((po) => {
                          const waNum = String(po.mobile || '').replace(/\D/g, '');
                          const waMsg = encodeURIComponent(
                            `Hello ${po.employeeName}, your salary of ${formatCurrency(po.amountPaid, currency)} for ${po.monthLabel} has been paid via ${po.paymentMethod}${po.referenceNo ? ` (Ref: ${po.referenceNo})` : ''}. Receipt: ${po.receiptNumber}. - ${partner?.restaurantName || 'INMY'}`
                          );
                          return (
                            <tr key={po._id}>
                              <td className="px-3 py-2 font-mono font-bold text-slate-900">{po.receiptNumber}</td>
                              <td className="px-3 py-2 text-slate-600">
                                {po.paidDate ? new Date(po.paidDate).toLocaleDateString('en-IN') : '-'}
                              </td>
                              <td className="px-3 py-2">
                                <div className="font-semibold text-slate-900">{po.employeeName}</div>
                                <div className="text-slate-500">{po.role || '-'}</div>
                              </td>
                              <td className="px-3 py-2 font-medium">{po.monthLabel}</td>
                              <td className="px-3 py-2">
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                                  {po.paymentMethod}
                                </span>
                                {po.referenceNo && <div className="mt-0.5 text-[11px] text-slate-500">{po.referenceNo}</div>}
                              </td>
                              <td className="px-3 py-2 font-bold text-emerald-700">
                                {formatCurrency(po.amountPaid, currency)}
                              </td>
                              <td className="px-3 py-2 text-right space-x-1 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => downloadSalaryReceiptPdf(po, partner, currency)}
                                  title="Download Paid Salary Receipt PDF"
                                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-1 font-semibold text-indigo-700 hover:bg-indigo-100"
                                >
                                  <Download className="h-3 w-3" /> Receipt
                                </button>
                                {waNum && (
                                  <a
                                    href={`https://wa.me/${waNum}?text=${waMsg}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    title="Send Salary Paid Confirmation on WhatsApp"
                                    className="inline-flex rounded-lg p-1 text-emerald-600 hover:bg-emerald-50"
                                  >
                                    <MessageCircle className="h-4 w-4" />
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await apiRequest(`/business-tools/salary-payouts/${po._id}`, {
                                      method: 'DELETE',
                                      role: 'partner',
                                    });
                                    loadOverview();
                                  }}
                                  className="inline-flex rounded-lg p-1 text-slate-400 hover:text-rose-600"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {editingEmp && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                  <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
                    <div className="mb-4 flex items-center justify-between">
                      <h3 className="text-base font-bold">Edit Staff: {editingEmp.name}</h3>
                      <button onClick={() => setEditingEmp(null)}><X className="h-5 w-5" /></button>
                    </div>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        await apiRequest(`/business-tools/employees/${editingEmp._id}`, {
                          method: 'PUT',
                          role: 'partner',
                          body: {
                            name: editingEmp.name,
                            role: editingEmp.role,
                            mobile: editingEmp.mobile,
                            salary: Number(editingEmp.salary || 0),
                            perDayPay: Number(editingEmp.perDayPay || 0),
                            leaveDeductionPerDay: Number(editingEmp.leaveDeductionPerDay || 0),
                            bonus: Number(editingEmp.bonus || 0),
                            deductions: Number(editingEmp.deductions || 0),
                            performanceScore: Number(editingEmp.performanceScore || 85),
                            joinDate: editingEmp.joinDate || null,
                            status: editingEmp.status,
                          },
                        });
                        setEditingEmp(null);
                        loadOverview();
                      }}
                      className="space-y-3 text-xs"
                    >
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="mb-1 block font-semibold text-slate-600">Name</label>
                          <input required value={editingEmp.name} onChange={(e) => setEditingEmp({ ...editingEmp, name: e.target.value })} className="w-full rounded-xl border px-3 py-2" />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-slate-600">Role</label>
                          <input required value={editingEmp.role} onChange={(e) => setEditingEmp({ ...editingEmp, role: e.target.value })} className="w-full rounded-xl border px-3 py-2" />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-slate-600">Mobile</label>
                          <input value={editingEmp.mobile || ''} onChange={(e) => setEditingEmp({ ...editingEmp, mobile: e.target.value })} className="w-full rounded-xl border px-3 py-2" />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-slate-600">Join Date</label>
                          <input type="date" value={editingEmp.joinDate || ''} onChange={(e) => setEditingEmp({ ...editingEmp, joinDate: e.target.value })} className="w-full rounded-xl border px-3 py-2" />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-slate-600">Monthly Base Salary</label>
                          <input type="number" value={editingEmp.salary} onChange={(e) => setEditingEmp({ ...editingEmp, salary: e.target.value })} className="w-full rounded-xl border px-3 py-2" />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-emerald-700">Pay / Present Day</label>
                          <input type="number" value={editingEmp.perDayPay || 0} onChange={(e) => setEditingEmp({ ...editingEmp, perDayPay: e.target.value })} className="w-full rounded-xl border px-3 py-2" />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-rose-700">Deduct / Leave Day</label>
                          <input type="number" value={editingEmp.leaveDeductionPerDay || 0} onChange={(e) => setEditingEmp({ ...editingEmp, leaveDeductionPerDay: e.target.value })} className="w-full rounded-xl border px-3 py-2" />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-slate-600">Bonus</label>
                          <input type="number" value={editingEmp.bonus || 0} onChange={(e) => setEditingEmp({ ...editingEmp, bonus: e.target.value })} className="w-full rounded-xl border px-3 py-2" />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2 pt-2">
                        <button type="button" onClick={() => setEditingEmp(null)} className="rounded-xl border px-4 py-2 font-semibold">Cancel</button>
                        <button type="submit" className="rounded-xl bg-slate-900 px-5 py-2 font-semibold text-white">Save</button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 5. ACCOUNTING & FINANCE */}
          {tab === 'accounting' && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-4">
                <div className="rounded-2xl border bg-white p-4">
                  <div className="text-xs text-slate-500">Total Income</div>
                  <div className="mt-1 text-xl font-bold text-emerald-700">{formatCurrency(bi.totalIncome, currency)}</div>
                </div>
                <div className="rounded-2xl border bg-white p-4">
                  <div className="text-xs text-slate-500">Expenses + Purchases</div>
                  <div className="mt-1 text-xl font-bold text-rose-600">{formatCurrency(bi.totalExpenses, currency)}</div>
                </div>
                <div className="rounded-2xl border bg-white p-4">
                  <div className="text-xs text-slate-500">Recorded GST / Tax</div>
                  <div className="mt-1 text-xl font-bold text-slate-900">{formatCurrency(bi.totalGst, currency)}</div>
                </div>
                <div className="rounded-2xl border bg-white p-4">
                  <div className="text-xs text-slate-500">Net Profit &amp; Loss</div>
                  <div className="mt-1 text-xl font-bold text-slate-900">{formatCurrency(bi.netProfit, currency)}</div>
                </div>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiRequest('/business-tools/finance', {
                    method: 'POST',
                    role: 'partner',
                    body: {
                      ...finForm,
                      amount: Number(finForm.amount),
                      gstAmount: Number(finForm.gstAmount || 0),
                    },
                  });
                  setFinForm({ type: 'EXPENSE', category: 'Rent / Utilities', title: '', amount: '', gstAmount: '0', paymentMethod: 'CASH' });
                  loadOverview();
                }}
                className="grid gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-6"
              >
                <select value={finForm.type} onChange={(e) => setFinForm({ ...finForm, type: e.target.value })} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs">
                  <option value="EXPENSE">Expense</option>
                  <option value="INCOME">Other Income</option>
                </select>
                <input required placeholder="Category *" value={finForm.category} onChange={(e) => setFinForm({ ...finForm, category: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                <input required placeholder="Description *" value={finForm.title} onChange={(e) => setFinForm({ ...finForm, title: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                <input type="number" required placeholder={`Amount (${currency}) *`} value={finForm.amount} onChange={(e) => setFinForm({ ...finForm, amount: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                <select value={finForm.paymentMethod} onChange={(e) => setFinForm({ ...finForm, paymentMethod: e.target.value })} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs">
                  <option value="CASH">CASH</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK">BANK</option>
                  <option value="CARD">CARD</option>
                </select>
                <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white">
                  <Plus className="h-3.5 w-3.5" /> Record
                </button>
              </form>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Category / Method</th>
                      <th className="px-4 py-3">Description</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data?.financeEntries || []).map((f) => (
                      <tr key={f._id}>
                        <td className="px-4 py-2.5">
                          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${f.type === 'INCOME' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                            {f.type}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-xs">{f.category} • {f.paymentMethod || 'CASH'}</td>
                        <td className="px-4 py-2.5 font-medium">{f.title}</td>
                        <td className="px-4 py-2.5 font-bold">{formatCurrency(f.amount, currency)}</td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            onClick={async () => {
                              await apiRequest(`/business-tools/finance/${f._id}`, { method: 'DELETE', role: 'partner' });
                              loadOverview();
                            }}
                            className="p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 6. INVENTORY */}
          {tab === 'inventory' && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border bg-white p-5">
                  <div className="text-xs text-slate-500">Total Products / Medicines</div>
                  <div className="mt-2 text-2xl font-bold">{bi.inventoryCount || 0}</div>
                </div>
                <div className="rounded-2xl border bg-white p-5">
                  <div className="text-xs text-slate-500">Total Stock Valuation</div>
                  <div className="mt-2 text-2xl font-bold">{formatCurrency(bi.stockValuation, currency)}</div>
                </div>
                <div className="rounded-2xl border bg-white p-5">
                  <div className="text-xs text-slate-500">Low Stock Alerts</div>
                  <div className="mt-2 text-2xl font-bold text-amber-600">{bi.lowStockCount || 0}</div>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Item</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Barcode</th>
                      <th className="px-4 py-3">Stock</th>
                      <th className="px-4 py-3 text-right">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data?.inventoryItems || []).map((item) => {
                      const isLow = item.stock <= item.lowStockThreshold;
                      return (
                        <tr key={item._id}>
                          <td className="px-4 py-2.5 font-semibold text-slate-900">{item.name}</td>
                          <td className="px-4 py-2.5 text-xs text-slate-600">{item.category}</td>
                          <td className="px-4 py-2.5 font-mono text-xs text-slate-500">{item.barcode || '-'}</td>
                          <td className="px-4 py-2.5">
                            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${isLow ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'}`}>
                              {isLow && <AlertTriangle className="h-3 w-3" />}
                              {item.stock}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right font-bold">
                            {formatCurrency(item.stock * item.price, currency)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Multi-Branch / Godown Stock Transfer */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Multi-Branch / Godown Stock Transfer</h3>
                  <p className="text-xs text-slate-500">Log stock movement between branches, godowns, or counters</p>
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await apiRequest('/business-tools/transfers', {
                      method: 'POST',
                      role: 'partner',
                      body: { ...transferForm, quantity: Number(transferForm.quantity) },
                    });
                    setTransferForm({ ...transferForm, itemName: '', quantity: '1', note: '' });
                    loadOverview();
                  }}
                  className="grid gap-2.5 sm:grid-cols-6"
                >
                  <input required placeholder="From Location *" value={transferForm.fromLocation} onChange={(e) => setTransferForm({ ...transferForm, fromLocation: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                  <input required placeholder="To Location *" value={transferForm.toLocation} onChange={(e) => setTransferForm({ ...transferForm, toLocation: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                  <input required placeholder="Item / Medicine Name *" value={transferForm.itemName} onChange={(e) => setTransferForm({ ...transferForm, itemName: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                  <input type="number" min="1" required placeholder="Qty *" value={transferForm.quantity} onChange={(e) => setTransferForm({ ...transferForm, quantity: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                  <input placeholder="Note (optional)" value={transferForm.note} onChange={(e) => setTransferForm({ ...transferForm, note: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                  <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white">
                    <Plus className="h-3.5 w-3.5" /> Transfer
                  </button>
                </form>

                {(data?.branchTransfers || []).length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b bg-slate-50 text-slate-500 uppercase">
                        <tr>
                          <th className="px-3 py-2">Date</th>
                          <th className="px-3 py-2">Item</th>
                          <th className="px-3 py-2">Route</th>
                          <th className="px-3 py-2">Qty</th>
                          <th className="px-3 py-2">Note</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(data?.branchTransfers || []).map((tr) => (
                          <tr key={tr._id}>
                            <td className="px-3 py-2 text-slate-500">{new Date(tr.createdAt).toLocaleDateString('en-IN')}</td>
                            <td className="px-3 py-2 font-semibold text-slate-900">{tr.itemName}</td>
                            <td className="px-3 py-2">{tr.fromLocation} → {tr.toLocation}</td>
                            <td className="px-3 py-2 font-bold">{tr.quantity}</td>
                            <td className="px-3 py-2 text-slate-500">{tr.note || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 7. PROJECTS & TASKS */}
          {tab === 'projects' && (
            <div className="space-y-5">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiRequest('/business-tools/projects', {
                    method: 'POST',
                    role: 'partner',
                    body: { ...projForm, progress: Number(projForm.progress || 0) },
                  });
                  setProjForm({ title: '', teamMembers: '', deadline: '', status: 'IN_PROGRESS', progress: '25' });
                  loadOverview();
                }}
                className="grid gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-5"
              >
                <input required placeholder="Project / Work Name *" value={projForm.title} onChange={(e) => setProjForm({ ...projForm, title: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                <input placeholder="Team / Assignee" value={projForm.teamMembers} onChange={(e) => setProjForm({ ...projForm, teamMembers: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                <input type="date" value={projForm.deadline} onChange={(e) => setProjForm({ ...projForm, deadline: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                <input type="number" min="0" max="100" placeholder="Progress %" value={projForm.progress} onChange={(e) => setProjForm({ ...projForm, progress: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white">
                  <Plus className="h-3.5 w-3.5" /> Add Project
                </button>
              </form>

              <div className="grid gap-4 sm:grid-cols-2">
                {(data?.projects || []).map((pr) => (
                  <div key={pr._id} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-bold text-slate-900">{pr.title}</div>
                        <div className="text-xs text-slate-500">
                          Team: {pr.teamMembers || '-'} {pr.deadline ? `• Due: ${new Date(pr.deadline).toLocaleDateString('en-IN')}` : ''}
                        </div>
                      </div>
                      <button
                        onClick={async () => {
                          await apiRequest(`/business-tools/projects/${pr._id}`, { method: 'DELETE', role: 'partner' });
                          loadOverview();
                        }}
                        className="p-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <select
                        value={pr.status}
                        onChange={async (e) => {
                          await apiRequest(`/business-tools/projects/${pr._id}`, {
                            method: 'PUT',
                            role: 'partner',
                            body: { status: e.target.value, progress: e.target.value === 'COMPLETED' ? 100 : pr.progress },
                          });
                          loadOverview();
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                      >
                        <option value="PLANNING">PLANNING</option>
                        <option value="IN_PROGRESS">IN_PROGRESS</option>
                        <option value="COMPLETED">COMPLETED</option>
                        <option value="ON_HOLD">ON_HOLD</option>
                      </select>
                      <button
                        type="button"
                        onClick={async () => {
                          const nextProg = Math.min(100, (pr.progress || 0) + 25);
                          await apiRequest(`/business-tools/projects/${pr._id}`, {
                            method: 'PUT',
                            role: 'partner',
                            body: { progress: nextProg, status: nextProg === 100 ? 'COMPLETED' : pr.status },
                          });
                          loadOverview();
                        }}
                        className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-200"
                      >
                        {pr.progress}% (+25%)
                      </button>
                    </div>

                    <div className="space-y-1.5 border-t border-slate-100 pt-2.5">
                      {(pr.tasks || []).map((tk, idx) => (
                        <label key={idx} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={tk.done}
                            onChange={async () => {
                              const nextTasks = pr.tasks.map((item, i) =>
                                i === idx ? { ...item, done: !item.done } : item
                              );
                              await apiRequest(`/business-tools/projects/${pr._id}`, {
                                method: 'PUT',
                                role: 'partner',
                                body: { tasks: nextTasks },
                              });
                              loadOverview();
                            }}
                          />
                          <span className={tk.done ? 'line-through text-slate-400' : ''}>{tk.title}</span>
                        </label>
                      ))}
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const title = (taskInputs[pr._id] || '').trim();
                          if (!title) return;
                          const nextTasks = [...(pr.tasks || []), { title, done: false }];
                          await apiRequest(`/business-tools/projects/${pr._id}`, {
                            method: 'PUT',
                            role: 'partner',
                            body: { tasks: nextTasks },
                          });
                          setTaskInputs((prev) => ({ ...prev, [pr._id]: '' }));
                          loadOverview();
                        }}
                        className="flex gap-1.5 pt-1"
                      >
                        <input
                          type="text"
                          value={taskInputs[pr._id] || ''}
                          onChange={(e) => setTaskInputs((prev) => ({ ...prev, [pr._id]: e.target.value }))}
                          placeholder="Add sub-task..."
                          className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                        />
                        <button type="submit" className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white">
                          <CheckSquare className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    </div>
                  </div>
                ))}
              </div>

              {/* Job Cards & Repair Status Tracking */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Job Cards &amp; Repair Tracking</h3>
                  <p className="text-xs text-slate-500">Track repair / service jobs from Received to Ready &amp; notify customers on WhatsApp</p>
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await apiRequest('/business-tools/job-cards', {
                      method: 'POST',
                      role: 'partner',
                      body: { ...jobForm, estimatedCost: Number(jobForm.estimatedCost || 0) },
                    });
                    setJobForm({ customerName: '', customerMobile: '', deviceOrItem: '', issueDescription: '', estimatedCost: '' });
                    loadOverview();
                  }}
                  className="grid gap-2.5 sm:grid-cols-6"
                >
                  <input required placeholder="Customer Name *" value={jobForm.customerName} onChange={(e) => setJobForm({ ...jobForm, customerName: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                  <input required placeholder="Mobile *" value={jobForm.customerMobile} onChange={(e) => setJobForm({ ...jobForm, customerMobile: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                  <input required placeholder="Device / Item *" value={jobForm.deviceOrItem} onChange={(e) => setJobForm({ ...jobForm, deviceOrItem: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                  <input placeholder="Issue / Service Note" value={jobForm.issueDescription} onChange={(e) => setJobForm({ ...jobForm, issueDescription: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                  <input type="number" min="0" placeholder={`Est. Cost (${currency})`} value={jobForm.estimatedCost} onChange={(e) => setJobForm({ ...jobForm, estimatedCost: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                  <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white">
                    <Plus className="h-3.5 w-3.5" /> Create Job
                  </button>
                </form>

                {(data?.jobCards || []).length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b bg-slate-50 text-slate-500 uppercase">
                        <tr>
                          <th className="px-3 py-2">Job #</th>
                          <th className="px-3 py-2">Customer</th>
                          <th className="px-3 py-2">Device / Issue</th>
                          <th className="px-3 py-2">Est. Cost</th>
                          <th className="px-3 py-2">Status</th>
                          <th className="px-3 py-2 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(data?.jobCards || []).map((jc) => {
                          const waNum = String(jc.customerMobile || '').replace(/\D/g, '');
                          const waMsg = encodeURIComponent(
                            `Hello ${jc.customerName}, your Job Card ${jc.jobNumber} (${jc.deviceOrItem}) status is now: ${jc.status}. Est. Cost: ${formatCurrency(jc.estimatedCost || 0, currency)}. - ${partner?.restaurantName || 'INMY'}`
                          );
                          return (
                            <tr key={jc._id}>
                              <td className="px-3 py-2 font-mono font-bold text-slate-900">{jc.jobNumber}</td>
                              <td className="px-3 py-2">
                                <div className="font-semibold text-slate-900">{jc.customerName}</div>
                                <div className="text-slate-500">{jc.customerMobile}</div>
                              </td>
                              <td className="px-3 py-2">
                                <div className="font-semibold">{jc.deviceOrItem}</div>
                                <div className="text-slate-500">{jc.issueDescription || '-'}</div>
                              </td>
                              <td className="px-3 py-2 font-bold">{formatCurrency(jc.estimatedCost || 0, currency)}</td>
                              <td className="px-3 py-2">
                                <select
                                  value={jc.status}
                                  onChange={async (e) => {
                                    await apiRequest(`/business-tools/job-cards/${jc._id}`, {
                                      method: 'PUT',
                                      role: 'partner',
                                      body: { status: e.target.value },
                                    });
                                    loadOverview();
                                  }}
                                  className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                                >
                                  <option value="RECEIVED">RECEIVED</option>
                                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                                  <option value="READY">READY</option>
                                  <option value="DELIVERED">DELIVERED</option>
                                </select>
                              </td>
                              <td className="px-3 py-2 text-right space-x-1">
                                <a
                                  href={`https://wa.me/${waNum}?text=${waMsg}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  title="Send WhatsApp Status Update"
                                  className="inline-flex rounded-lg p-1 text-emerald-600 hover:bg-emerald-50"
                                >
                                  <MessageCircle className="h-4 w-4" />
                                </a>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await apiRequest(`/business-tools/job-cards/${jc._id}`, { method: 'DELETE', role: 'partner' });
                                    loadOverview();
                                  }}
                                  className="inline-flex rounded-lg p-1 text-slate-400 hover:text-rose-600"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 8. HELPDESK / SUPPORT */}
          {tab === 'helpdesk' && (
            <div className="space-y-5">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiRequest('/business-tools/tickets', {
                    method: 'POST',
                    role: 'partner',
                    body: { ...tktForm, slaHours: Number(tktForm.slaHours || 24) },
                  });
                  setTktForm({ customerName: '', customerMobile: '', subject: '', priority: 'MEDIUM', assignedTo: 'Support Team', slaHours: '24' });
                  loadOverview();
                }}
                className="grid gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-6"
              >
                <input required placeholder="Customer Name *" value={tktForm.customerName} onChange={(e) => setTktForm({ ...tktForm, customerName: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                <input placeholder="Mobile" value={tktForm.customerMobile} onChange={(e) => setTktForm({ ...tktForm, customerMobile: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                <input required placeholder="Complaint / Issue *" value={tktForm.subject} onChange={(e) => setTktForm({ ...tktForm, subject: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                <input placeholder="Assign To" value={tktForm.assignedTo} onChange={(e) => setTktForm({ ...tktForm, assignedTo: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                <select value={tktForm.priority} onChange={(e) => setTktForm({ ...tktForm, priority: e.target.value })} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs">
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                </select>
                <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white">
                  <Plus className="h-3.5 w-3.5" /> Create Ticket
                </button>
              </form>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Ticket #</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Issue &amp; Assignee</th>
                      <th className="px-4 py-3">Priority / SLA</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data?.tickets || []).map((t) => (
                      <tr key={t._id}>
                        <td className="px-4 py-2.5 font-mono text-xs font-bold">{t.ticketNumber}</td>
                        <td className="px-4 py-2.5 text-xs">{t.customerName} ({t.customerMobile || '-'})</td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-900">{t.subject}</div>
                          <div className="text-[11px] text-slate-500">Assigned: {t.assignedTo || 'Support Team'}</div>
                        </td>
                        <td className="px-4 py-2.5 text-xs">{t.priority} • {t.slaHours}h SLA</td>
                        <td className="px-4 py-2.5">
                          <select
                            value={t.status}
                            onChange={async (e) => {
                              await apiRequest(`/business-tools/tickets/${t._id}`, {
                                method: 'PUT',
                                role: 'partner',
                                body: { status: e.target.value },
                              });
                              loadOverview();
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                          >
                            <option value="OPEN">OPEN</option>
                            <option value="IN_PROGRESS">IN_PROGRESS</option>
                            <option value="RESOLVED">RESOLVED</option>
                          </select>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            onClick={async () => {
                              await apiRequest(`/business-tools/tickets/${t._id}`, { method: 'DELETE', role: 'partner' });
                              loadOverview();
                            }}
                            className="p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
