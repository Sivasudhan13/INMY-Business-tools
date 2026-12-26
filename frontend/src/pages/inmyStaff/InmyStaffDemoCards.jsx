import { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Eye, MessageCircle, XCircle } from 'lucide-react';
import { apiRequest } from '../../lib/api';

const STATUS_BADGE = {
  SENT: 'bg-slate-100 text-slate-700',
  VIEWED: 'bg-sky-100 text-sky-700',
  ACCEPTED: 'bg-emerald-100 text-emerald-700',
  DECLINED: 'bg-rose-100 text-rose-700',
};

export default function InmyStaffDemoCards() {
  const [demos, setDemos] = useState([]);
  const [shareInputs, setShareInputs] = useState({});
  const [msg, setMsg] = useState('');

  async function load() {
    try {
      const res = await apiRequest('/ops/staff/demos', { role: 'inmy_staff' });
      setDemos(res.demos || []);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function updateStatus(id, status) {
    await apiRequest(`/ops/staff/demos/${id}/status`, {
      method: 'PATCH',
      role: 'inmy_staff',
      body: { status },
    });
    setMsg(`Demo status updated to ${status}`);
    await load();
  }

  function handleSendWhatsApp(demo) {
    const inp = shareInputs[demo._id] || {};
    const companyName = String(inp.companyName || '').trim() || 'Your Company';
    const rawDigits = String(inp.mobile || '').replace(/\D/g, '');
    const phone = rawDigits.length === 10 ? `91${rawDigits}` : rawDigits;

    const lines = [
      `*InMy Solution Demo For Your Company — ${companyName}*`,
      `Demo: *${demo.cardTitle}*`,
      ``,
      `*Demo Link:* ${demo.demoUrl}`,
      demo.adminUrl ? `*Admin Link:* ${demo.adminUrl}` : '',
      ...(demo.extraUrls || []).map((eu) => `*${eu.label || 'Link'}:* ${eu.url}`),
      ``,
      (demo.loginId || demo.loginPassword)
        ? `*Login Credentials:*\nID: *${demo.loginId || '-'}*\nPassword: *${demo.loginPassword || '-'}*`
        : '',
      ``,
      `Please review the demo above and let us know if you would like to proceed!`,
    ].filter((x) => x !== null && x !== undefined);

    window.open(
      `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`,
      '_blank',
      'noopener,noreferrer'
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin Demo URLs &amp; Client Share</h1>
        <p className="text-sm text-slate-500">
          View demo links &amp; credentials sent by Admin, update your status, and share directly to clients on WhatsApp.
        </p>
      </div>

      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {msg}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {demos.map((d) => {
          const inp = shareInputs[d._id] || { companyName: '', mobile: '' };
          return (
            <div key={d._id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">{d.cardTitle}</h2>
                  <p className="text-xs text-slate-500">
                    Sent: {new Date(d.createdAt).toLocaleDateString('en-IN')}
                  </p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_BADGE[d.status] || STATUS_BADGE.SENT}`}>
                  {d.status}
                </span>
              </div>

              {/* Links & Credentials */}
              <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-600">Demo URL:</span>
                  <a href={d.demoUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-orange-600 underline truncate max-w-[240px]">
                    <ExternalLink className="h-3 w-3 shrink-0" /> {d.demoUrl}
                  </a>
                </div>
                {d.adminUrl && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-600">Admin URL:</span>
                    <a href={d.adminUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-indigo-600 underline truncate max-w-[240px]">
                      <ExternalLink className="h-3 w-3 shrink-0" /> {d.adminUrl}
                    </a>
                  </div>
                )}
                {(d.extraUrls || []).map((eu, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-600">{eu.label || 'Link'}:</span>
                    <a href={eu.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-slate-800 underline truncate max-w-[240px]">
                      <ExternalLink className="h-3 w-3 shrink-0" /> {eu.url}
                    </a>
                  </div>
                ))}
                {(d.loginId || d.loginPassword) && (
                  <div className="mt-2 border-t border-slate-200 pt-2 font-mono text-xs text-slate-900">
                    ID: <strong>{d.loginId || '-'}</strong> • Password:{' '}
                    <strong>{d.loginPassword || '-'}</strong>
                  </div>
                )}
              </div>

              {/* Status Buttons */}
              <div className="flex flex-wrap gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => updateStatus(d._id, 'VIEWED')}
                  className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 font-bold text-sky-700"
                >
                  <Eye className="h-3.5 w-3.5" /> Viewed
                </button>
                <button
                  type="button"
                  onClick={() => updateStatus(d._id, 'ACCEPTED')}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-bold text-emerald-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Accept Demo
                </button>
                <button
                  type="button"
                  onClick={() => updateStatus(d._id, 'DECLINED')}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 font-bold text-rose-700"
                >
                  <XCircle className="h-3.5 w-3.5" /> Decline
                </button>
              </div>

              {/* Share to Client on WhatsApp */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 space-y-2">
                <div className="text-xs font-bold text-emerald-900">
                  Share Demo to Client on WhatsApp
                </div>
                <div className="grid gap-2 sm:grid-cols-2 text-xs">
                  <input
                    placeholder="Client / Company Name *"
                    value={inp.companyName || ''}
                    onChange={(e) =>
                      setShareInputs({
                        ...shareInputs,
                        [d._id]: { ...inp, companyName: e.target.value },
                      })
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  />
                  <input
                    placeholder="Client WhatsApp Mobile *"
                    value={inp.mobile || ''}
                    onChange={(e) =>
                      setShareInputs({
                        ...shareInputs,
                        [d._id]: { ...inp, mobile: e.target.value },
                      })
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleSendWhatsApp(d)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4" /> Send Demo Statement + Links on WhatsApp
                </button>
              </div>
            </div>
          );
        })}

        {demos.length === 0 && (
          <div className="md:col-span-2 rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No Demo URL cards sent by Admin yet.
          </div>
        )}
      </div>
    </div>
  );
}
