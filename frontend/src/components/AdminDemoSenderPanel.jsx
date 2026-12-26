import { useEffect, useState } from 'react';
import { ExternalLink, Plus, Send, Trash2 } from 'lucide-react';
import { apiRequest } from '../lib/api';

const STATUS_BADGE = {
  SENT: 'bg-slate-100 text-slate-700',
  VIEWED: 'bg-sky-100 text-sky-700',
  ACCEPTED: 'bg-emerald-100 text-emerald-700',
  DECLINED: 'bg-rose-100 text-rose-700',
};

export default function AdminDemoSenderPanel({ staffList = [] }) {
  const [demos, setDemos] = useState([]);
  const [form, setForm] = useState({
    cardTitle: '',
    demoUrl: '',
    adminUrl: '',
    loginId: '',
    loginPassword: '',
    notes: '',
    assignedStaffId: '',
    extraUrls: [{ label: 'POS / Store URL', url: '' }],
  });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  async function load() {
    try {
      const res = await apiRequest('/ops/admin/demos', { role: 'admin' });
      setDemos(res.demos || []);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (staffList.length > 0 && !form.assignedStaffId) {
      setForm((f) => ({ ...f, assignedStaffId: staffList[0]._id }));
    }
  }, [staffList]);

  async function handleSend(e) {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      await apiRequest('/ops/admin/demos', {
        method: 'POST',
        role: 'admin',
        body: form,
      });
      setForm({
        cardTitle: '',
        demoUrl: '',
        adminUrl: '',
        loginId: '',
        loginPassword: '',
        notes: '',
        assignedStaffId: form.assignedStaffId,
        extraUrls: [{ label: 'POS / Store URL', url: '' }],
      });
      setMsg('Demo URL card sent to Staff!');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
      <div>
        <h2 className="text-base font-bold text-slate-900">
          Send Demo URLs &amp; Credentials Card to Staff
        </h2>
        <p className="text-xs text-slate-500">
          Send Demo URL, Admin URL, extra URLs, and ID/Password in one card to any Staff and track whether they viewed or accepted it.
        </p>
      </div>

      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700">
          {msg}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSend} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
        <div className="grid gap-2.5 sm:grid-cols-3">
          <select
            required
            value={form.assignedStaffId}
            onChange={(e) => setForm({ ...form, assignedStaffId: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold"
          >
            <option value="">-- Select Staff --</option>
            {staffList.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name} (@{s.username})
              </option>
            ))}
          </select>
          <input
            required
            placeholder="Demo Card Title (e.g. Restaurant POS Demo) *"
            value={form.cardTitle}
            onChange={(e) => setForm({ ...form, cardTitle: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2"
          />
          <input
            required
            placeholder="Main Demo URL *"
            value={form.demoUrl}
            onChange={(e) => setForm({ ...form, demoUrl: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2"
          />
          <input
            placeholder="Admin URL (Optional)"
            value={form.adminUrl}
            onChange={(e) => setForm({ ...form, adminUrl: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2"
          />
          <input
            placeholder="Demo Login ID"
            value={form.loginId}
            onChange={(e) => setForm({ ...form, loginId: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2"
          />
          <input
            placeholder="Demo Password"
            value={form.loginPassword}
            onChange={(e) => setForm({ ...form, loginPassword: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2"
          />
        </div>

        {/* Extra URLs */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-700">Additional URLs (Optional)</span>
            <button
              type="button"
              onClick={() =>
                setForm({ ...form, extraUrls: [...form.extraUrls, { label: '', url: '' }] })
              }
              className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-300 px-2.5 py-1 font-bold text-slate-700"
            >
              <Plus className="h-3 w-3" /> Add URL
            </button>
          </div>
          {form.extraUrls.map((eu, idx) => (
            <div key={idx} className="flex gap-2">
              <input
                placeholder="Label (e.g. Store URL)"
                value={eu.label}
                onChange={(e) => {
                  const next = [...form.extraUrls];
                  next[idx].label = e.target.value;
                  setForm({ ...form, extraUrls: next });
                }}
                className="w-40 rounded-lg border border-slate-300 bg-white px-3 py-1.5"
              />
              <input
                placeholder="https://..."
                value={eu.url}
                onChange={(e) => {
                  const next = [...form.extraUrls];
                  next[idx].url = e.target.value;
                  setForm({ ...form, extraUrls: next });
                }}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5"
              />
              <button
                type="button"
                onClick={() =>
                  setForm({ ...form, extraUrls: form.extraUrls.filter((_, i) => i !== idx) })
                }
                className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 font-bold text-white hover:bg-orange-700"
        >
          <Send className="h-3.5 w-3.5" /> Send Demo Card to Staff
        </button>
      </form>

      {/* Sent Demo Cards */}
      <div className="grid gap-3 md:grid-cols-2">
        {demos.map((d) => (
          <div key={d._id} className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold text-slate-900">{d.cardTitle}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${STATUS_BADGE[d.status] || STATUS_BADGE.SENT}`}>
                {d.status}
              </span>
            </div>
            <div className="text-slate-500">Staff: {d.assignedStaffId?.name || '-'}</div>
            <div className="flex flex-wrap gap-2 pt-1">
              <a href={d.demoUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-orange-600 underline">
                <ExternalLink className="h-3 w-3" /> Demo URL
              </a>
              {d.adminUrl && (
                <a href={d.adminUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-indigo-600 underline">
                  <ExternalLink className="h-3 w-3" /> Admin URL
                </a>
              )}
            </div>
            {(d.loginId || d.loginPassword) && (
              <div className="rounded bg-slate-50 px-2 py-1 font-mono text-[11px]">
                ID: <strong>{d.loginId || '-'}</strong> • Pass: <strong>{d.loginPassword || '-'}</strong>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
