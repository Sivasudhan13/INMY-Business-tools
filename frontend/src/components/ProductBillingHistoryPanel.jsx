import { useEffect, useState } from 'react';
import jsPDF from 'jspdf';
import { CheckCircle2, FileText, PenTool, Wallet } from 'lucide-react';
import { apiRequest } from '../lib/api';

function downloadBalancePaidReceiptPdf(rec) {
  const doc = new jsPDF({ unit: 'mm', format: 'a5' });
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text('InMySolution — Balance Payment Receipt', 12, 18);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Invoice #: ${rec.invoiceNumber}`, 12, 26);
  doc.text(`Date: ${new Date().toLocaleDateString('en-IN')}`, 12, 31);
  doc.line(12, 35, 136, 35);

  const total = Number(rec.totalAmount || 0);
  const adv = Number(rec.advancePaid || 0);
  const bal = Number(rec.balanceDue || 0);

  const rows = [
    ['Business Name:', rec.businessName || '-'],
    ['Client Name:', rec.clientName || '-'],
    ['Mobile:', rec.mobile || '-'],
    ['Total Bill Amount:', `Rs. ${total.toFixed(2)}`],
    ['Advance / Half Paid:', `Rs. ${adv.toFixed(2)}`],
    ['Balance Remaining:', `Rs. ${bal.toFixed(2)}`],
    ['Payment Status:', bal <= 0 || rec.amountCollected ? 'AMOUNT COLLECTED (PAID IN FULL)' : 'ADVANCE / BALANCE PENDING'],
    ['Confirmation Status:', rec.confirmationSigned ? 'CONFIRMATION SIGNED' : 'Pending Signature'],
    ['Responsible Staff:', `${rec.responsibleStaffName || rec.createdByName || 'INMY Staff'} ${rec.responsibleStaffMobile ? `(${rec.responsibleStaffMobile})` : ''}`],
  ];

  let y = 43;
  rows.forEach(([k, v]) => {
    doc.setFont('helvetica', 'bold');
    doc.text(k, 12, y);
    doc.setFont('helvetica', 'normal');
    doc.text(String(v), 54, y);
    y += 7;
  });

  y += 10;
  doc.line(12, y + 8, 64, y + 8);
  doc.line(82, y + 8, 136, y + 8);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.text(rec.responsibleStaffName || rec.createdByName || 'INMY Staff', 12, y + 5);
  doc.text(rec.clientName || 'Client', 82, y + 5);
  doc.setFont('helvetica', 'normal');
  doc.text('Staff Signature', 12, y + 13);
  doc.text('Client Signature', 82, y + 13);
  doc.setFont('helvetica', 'bold');
  doc.text('Terms and Conditions & Privacy Policy Accepted', 12, y + 21);

  doc.save(`${rec.invoiceNumber || 'INMY-SW'}-Receipt.pdf`);
}

export default function ProductBillingHistoryPanel({ role = 'inmy_manager' }) {
  const isAdmin = role === 'admin';
  const basePath = isAdmin
    ? '/ops/admin/products'
    : role === 'inmy_manager'
      ? '/ops/manager/products'
      : '/ops/staff/products';

  const [records, setRecords] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    try {
      const res = await apiRequest(basePath, { role });
      setRecords(res.records || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [basePath]);

  async function updateStatus(rec, patch, generateReceipt = false) {
    setError('');
    setMsg('');
    try {
      const res = await apiRequest(`${basePath}/${rec._id}/billing-status`, {
        method: 'PATCH',
        role,
        body: patch,
      });
      const updated = res.record || { ...rec, ...patch };
      if (generateReceipt) {
        downloadBalancePaidReceiptPdf(updated);
      }
      setMsg(`Updated status for ${rec.businessName} (${rec.invoiceNumber})`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const filtered = records.filter((r) => {
    if (filter === 'PENDING') return Number(r.balanceDue || 0) > 0 && !r.amountCollected;
    if (filter === 'SIGNED') return Boolean(r.confirmationSigned);
    if (filter === 'COLLECTED') return Boolean(r.amountCollected);
    return true;
  });

  const totalPendingBalance = records.reduce(
    (s, r) => s + (!r.amountCollected ? Number(r.balanceDue || 0) : 0),
    0
  );
  const halfPayCount = records.filter((r) => Number(r.balanceDue || 0) > 0 && !r.amountCollected).length;
  const collectedCount = records.filter((r) => r.amountCollected).length;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          {isAdmin ? 'Product Billing History (Advance & Status Tracker)' : 'Billing History'}
        </h2>
        <p className="text-xs text-slate-500">
          Track advance / half-payment bills, generate balance receipts, and update Confirmation Signed &amp; Amount Collected status.
        </p>
      </div>

      {/* KPIs */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">Total Product Bills</div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">{records.length}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">Half-Pay / Balance Pending</div>
          <div className="mt-1 text-2xl font-extrabold text-orange-600">{halfPayCount}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">Total Balance Due</div>
          <div className="mt-1 text-2xl font-extrabold text-rose-600">
            ₹{totalPendingBalance.toFixed(2)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">Amount Collected</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700">{collectedCount}</div>
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-700">
          {msg}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'ALL', label: `All Bills (${records.length})` },
          { key: 'PENDING', label: `Balance Pending (${halfPayCount})` },
          { key: 'SIGNED', label: 'Confirmation Signed' },
          { key: 'COLLECTED', label: 'Amount Collected' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setFilter(t.key)}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
              filter === t.key
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-sm text-slate-500">Loading billing history...</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No bills found in this category.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((rec) => {
            const bal = Number(rec.balanceDue || 0);
            return (
              <div key={rec._id} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                        {rec.invoiceNumber}
                      </span>
                      <span className="text-base font-extrabold text-slate-900">
                        {rec.businessName}
                      </span>
                      {rec.confirmationSigned && (
                        <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                          Confirmation Signed
                        </span>
                      )}
                      {rec.amountCollected ? (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                          Amount Collected
                        </span>
                      ) : (
                        <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-[11px] font-bold text-orange-700">
                          Advance / Balance Pending
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Client: {rec.clientName} {rec.mobile ? `• ${rec.mobile}` : ''} • Staff:{' '}
                      {rec.responsibleStaffName || rec.createdByName || '-'} •{' '}
                      {new Date(rec.createdAt).toLocaleDateString('en-IN')}
                    </p>
                  </div>

                  <div className="text-right text-xs space-y-0.5">
                    <div className="text-sm font-extrabold text-slate-900">
                      Total: ₹{Number(rec.totalAmount || 0).toFixed(2)}
                    </div>
                    <div className="font-semibold text-emerald-700">
                      Advance / Paid: ₹{Number(rec.advancePaid || 0).toFixed(2)}
                    </div>
                    <div className="font-extrabold text-orange-600">
                      Balance Due: ₹{bal.toFixed(2)}
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3 text-xs">
                  <button
                    type="button"
                    onClick={() => downloadBalancePaidReceiptPdf(rec)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 font-bold text-white hover:bg-slate-800"
                  >
                    <FileText className="h-3.5 w-3.5" /> Balance Receipt PDF
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      updateStatus(rec, { confirmationSigned: !rec.confirmationSigned }, false)
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold ${
                      rec.confirmationSigned
                        ? 'border border-indigo-300 bg-indigo-50 text-indigo-700'
                        : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <PenTool className="h-3.5 w-3.5" />
                    {rec.confirmationSigned ? '✓ Confirmation Signed' : 'Mark Confirmation Signed'}
                  </button>

                  {!rec.amountCollected && (
                    <button
                      type="button"
                      onClick={() =>
                        updateStatus(rec, { amountCollected: true, collectBalance: true }, true)
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 font-bold text-white hover:bg-emerald-700"
                    >
                      <Wallet className="h-3.5 w-3.5" /> Collect Balance &amp; Generate Receipt
                    </button>
                  )}

                  {rec.amountCollected && (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-2 font-bold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Full Amount Collected
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
