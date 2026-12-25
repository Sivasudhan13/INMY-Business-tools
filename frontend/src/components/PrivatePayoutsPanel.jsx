import { useEffect, useState } from 'react';
import jsPDF from 'jspdf';
import { Download, Lock, Send } from 'lucide-react';
import { apiRequest } from '../lib/api';

function downloadDirectPayoutReceipt(payout) {
  const doc = new jsPDF({ unit: 'mm', format: 'a5' });
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text('INMY Business Tools — Direct Payout Receipt', 12, 18);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Receipt #: ${payout.receiptNumber}`, 12, 26);
  doc.text(`Date: ${new Date(payout.paidAt).toLocaleString('en-IN')}`, 12, 32);
  doc.line(12, 36, 136, 36);

  const rows = [
    ['Recipient:', payout.recipientName],
    ['Role:', payout.recipientRole === 'inmy_manager' ? 'INMY Manager' : 'INMY Staff'],
    ['Amount Paid:', `Rs. ${Number(payout.amount || 0).toFixed(2)}`],
    ['Payment Mode:', payout.paymentMode || 'UPI'],
    ['Reference:', payout.referenceNo || '-'],
    ['Paid By:', payout.paidByAdminName || 'Admin'],
    ['Note:', payout.note || '-'],
  ];
  let y = 45;
  rows.forEach(([k, v]) => {
    doc.setFont('helvetica', 'bold');
    doc.text(k, 12, y);
    doc.setFont('helvetica', 'normal');
    doc.text(String(v), 52, y);
    y += 8;
  });

  doc.save(`${payout.receiptNumber}.pdf`);
}

export default function PrivatePayoutsPanel({ role = 'admin', staffList = [], managers = [] }) {
  const isAdmin = role === 'admin';
  const endpoint = isAdmin
    ? '/ops/admin/private-payouts'
    : role === 'inmy_manager'
      ? '/ops/manager/private-payouts'
      : '/ops/staff/private-payouts';

  const [payouts, setPayouts] = useState([]);
  const [form, setForm] = useState({
    recipientRole: 'inmy_staff',
    recipientId: '',
    amount: '',
    paymentMode: 'UPI',
    referenceNo: '',
    note: '',
  });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  async function load() {
    try {
      const res = await apiRequest(endpoint, { role });
      setPayouts(res.payouts || []);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (form.recipientRole === 'inmy_staff' && staffList.length > 0 && !form.recipientId) {
      setForm((f) => ({ ...f, recipientId: staffList[0]._id }));
    }
    if (form.recipientRole === 'inmy_manager' && managers.length > 0 && !form.recipientId) {
      setForm((f) => ({ ...f, recipientId: managers[0]._id }));
    }
  }, [staffList, managers, form.recipientRole]);

  async function handleSend(e) {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      const res = await apiRequest('/ops/admin/private-payouts', {
        method: 'POST',
        role: 'admin',
        body: { ...form, amount: Number(form.amount) },
      });
      setForm({ ...form, amount: '', referenceNo: '', note: '' });
      setMsg(`Private payout recorded! Receipt #: ${res.payout?.receiptNumber}`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="inline-flex items-center gap-1.5 text-base font-bold text-slate-900">
            <Lock className="h-4 w-4 text-orange-600" />
            {isAdmin
              ? 'Private Direct Payouts (Admin → Staff / Manager)'
              : 'Direct Payout Receipts from Admin'}
          </h2>
          <p className="text-xs text-slate-500">
            {isAdmin
              ? 'Staff payouts are strictly hidden from Managers; Manager payouts are private to Admin & that Manager.'
              : 'Private direct payouts sent to you by Admin.'}
          </p>
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
          {msg}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      {isAdmin && (
        <form onSubmit={handleSend} className="grid gap-2.5 sm:grid-cols-6 text-xs rounded-xl border border-slate-200 bg-slate-50 p-3">
          <select
            value={form.recipientRole}
            onChange={(e) => setForm({ ...form, recipientRole: e.target.value, recipientId: '' })}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-semibold"
          >
            <option value="inmy_staff">INMY Staff (Hidden from Manager)</option>
            <option value="inmy_manager">INMY Manager (Private)</option>
          </select>
          <select
            required
            value={form.recipientId}
            onChange={(e) => setForm({ ...form, recipientId: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-semibold"
          >
            <option value="">-- Select Recipient --</option>
            {(form.recipientRole === 'inmy_manager' ? managers : staffList).map((u) => (
              <option key={u._id} value={u._id}>
                {u.name} (@{u.username})
              </option>
            ))}
          </select>
          <input
            type="number"
            required
            min="1"
            placeholder="Amount (₹) *"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-bold"
          />
          <input
            placeholder="UPI / Ref #"
            value={form.referenceNo}
            onChange={(e) => setForm({ ...form, referenceNo: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
          />
          <input
            placeholder="Note"
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-2 font-bold text-white hover:bg-slate-800"
          >
            <Send className="h-3.5 w-3.5" /> Pay &amp; Receipt
          </button>
        </form>
      )}

      <div className="space-y-2">
        {payouts.map((p) => (
          <div key={p._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs">
            <div>
              <div className="font-bold text-slate-900">
                {p.recipientName} • ₹{Number(p.amount || 0).toFixed(2)}
                <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                  {p.receiptNumber}
                </span>
              </div>
              <div className="text-slate-500">
                {new Date(p.paidAt).toLocaleDateString('en-IN')} • {p.paymentMode} {p.referenceNo ? `• Ref: ${p.referenceNo}` : ''} {p.note ? `• ${p.note}` : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={() => downloadDirectPayoutReceipt(p)}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700"
            >
              <Download className="h-3.5 w-3.5" /> Receipt PDF
            </button>
          </div>
        ))}
        {payouts.length === 0 && (
          <div className="text-xs text-slate-500">No private direct payouts recorded yet.</div>
        )}
      </div>
    </div>
  );
}
