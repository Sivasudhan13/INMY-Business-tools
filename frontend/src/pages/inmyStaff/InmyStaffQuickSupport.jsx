import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, LifeBuoy, MessageCircle, Plus, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';

export default function InmyStaffQuickSupport() {
  const [items, setItems] = useState([]);
  const [title, setTitle] = useState('');
  const [links, setLinks] = useState([
    { label: 'Website Link', url: '' },
    { label: 'Admin Panel', url: '' },
  ]);
  const [comment, setComment] = useState('');
  const [waPhones, setWaPhones] = useState({});
  const [copiedId, setCopiedId] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  async function load() {
    try {
      const res = await apiRequest('/ops/staff/quick-support', { role: 'inmy_staff' });
      setItems(res.items || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function addLinkRow() {
    setLinks((prev) => [...prev, { label: '', url: '' }]);
  }

  function updateLinkRow(idx, field, val) {
    setLinks((prev) => prev.map((l, i) => (i === idx ? { ...l, [field]: val } : l)));
  }

  function removeLinkRow(idx) {
    setLinks((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      await apiRequest('/ops/staff/quick-support', {
        method: 'POST',
        role: 'inmy_staff',
        body: { title: title || 'Quick Support Links', links, comment },
      });
      setTitle('');
      setLinks([
        { label: 'Website Link', url: '' },
        { label: 'Admin Panel', url: '' },
      ]);
      setComment('');
      setMsg('Quick Support card saved!');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  function buildShareText(item) {
    const lines = [
      `*${item.title}*`,
      '',
      ...(item.links || []).map((l) => `*${l.label || 'Link'}:* ${l.url}`),
      ...(item.comment ? ['', item.comment] : []),
    ];
    return lines.join('\n');
  }

  async function handleCopy(item) {
    try {
      await navigator.clipboard.writeText(buildShareText(item));
      setCopiedId(item._id);
      setTimeout(() => setCopiedId(''), 2000);
    } catch {
      // ignore
    }
  }

  function handleWhatsApp(item) {
    const raw = String(waPhones[item._id] || '').replace(/\D/g, '');
    const phone = raw.length === 10 ? `91${raw}` : raw;
    window.open(
      `https://wa.me/${phone}?text=${encodeURIComponent(buildShareText(item))}`,
      '_blank',
      'noopener,noreferrer'
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="inline-flex items-center gap-2 text-2xl font-bold text-slate-900">
          <LifeBuoy className="h-6 w-6 text-orange-600" /> Quick Support
        </h1>
        <p className="text-sm text-slate-500">
          Add multiple labeled links and custom comment notes for a customer so you can open or share them anytime.
        </p>
      </div>

      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {msg}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          {error}
        </div>
      )}

      {/* Create Quick Support Card */}
      <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">Create Quick Support Card</h2>
          <button
            type="button"
            onClick={addLinkRow}
            className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" /> Add Item / Link
          </button>
        </div>

        <input
          placeholder="Customer / Card Title (e.g. Sri Krishna Mart Support)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />

        <div className="space-y-2">
          {links.map((l, idx) => (
            <div key={idx} className="flex flex-wrap gap-2 items-center">
              <input
                placeholder="Label (e.g. POS Link / Demo / Support)"
                value={l.label}
                onChange={(e) => updateLinkRow(idx, 'label', e.target.value)}
                className="w-full sm:w-48 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
              />
              <input
                placeholder="https://..."
                value={l.url}
                onChange={(e) => updateLinkRow(idx, 'url', e.target.value)}
                className="flex-1 min-w-[200px] rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              {links.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeLinkRow(idx)}
                  className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            Comment Box (Instructions / Notes)
          </label>
          <textarea
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Write instructions, credentials note, or customer comment here..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          className="rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-700"
        >
          Save Quick Support Card
        </button>
      </form>

      {/* Saved Quick Support Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {items.map((item) => (
          <div key={item._id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-base font-extrabold text-slate-900">{item.title}</h3>
              <button
                type="button"
                onClick={async () => {
                  await apiRequest(`/ops/staff/quick-support/${item._id}`, {
                    method: 'DELETE',
                    role: 'inmy_staff',
                  });
                  await load();
                }}
                className="rounded-lg p-1 text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
              {(item.links || []).map((l, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-700">{l.label || 'Link'}:</span>
                  <a
                    href={l.url.startsWith('http') ? l.url : `https://${l.url}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-orange-600 underline truncate max-w-[220px]"
                  >
                    <ExternalLink className="h-3 w-3 shrink-0" /> {l.url}
                  </a>
                </div>
              ))}
            </div>

            {item.comment && (
              <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-700 whitespace-pre-wrap">
                {item.comment}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <input
                placeholder="Customer WhatsApp #"
                value={waPhones[item._id] || ''}
                onChange={(e) => setWaPhones({ ...waPhones, [item._id]: e.target.value })}
                className="flex-1 min-w-[140px] rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => handleWhatsApp(item)}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
              </button>
              <button
                type="button"
                onClick={() => handleCopy(item)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {copiedId === item._id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedId === item._id ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
