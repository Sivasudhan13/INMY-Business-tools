import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, X } from 'lucide-react';

export function getStaffLoginUrl(customPath = '/inmy-staff/login') {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}${customPath}`;
}

export function formatWhatsAppPhone(mobile = '') {
  const digits = String(mobile).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildStaffWelcomeMessage({ name, username, password, loginPath }) {
  const loginUrl = getStaffLoginUrl(loginPath);
  return [
    `*Welcome ${name || 'Team Member'}!* 👋`,
    `Your INMY Staff Portal account has been created.`,
    ``,
    `*Staff Login URL:*`,
    loginUrl,
    ``,
    `*Login Credentials:*`,
    `User ID / Username: *${username}*`,
    password ? `Password: *${password}*` : `Password: (Use your assigned password)`,
    ``,
    `Open the link above and enter your User ID & Password to sign in.`,
  ].join('\n');
}

export default function StaffShareModal({ shareData, onClose }) {
  const [whatsappMobile, setWhatsappMobile] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setWhatsappMobile(shareData?.mobile || '');
  }, [shareData]);

  if (!shareData) return null;

  const loginUrl = getStaffLoginUrl(shareData.loginPath || '/inmy-staff/login');
  const message = buildStaffWelcomeMessage({
    name: shareData.name,
    username: shareData.username,
    password: shareData.password,
    loginPath: shareData.loginPath || '/inmy-staff/login',
  });
  const waPhone = formatWhatsAppPhone(whatsappMobile);
  const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
              Welcome {shareData.name}!
            </span>
            <h3 className="mt-1.5 text-lg font-bold text-slate-900">
              Share Staff Login Details
            </h3>
            <p className="text-xs text-slate-500">
              Enter staff WhatsApp number and share their login URL, ID &amp; password.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
          <div>
            <p className="font-semibold text-slate-500">Staff Login URL</p>
            <p className="mt-0.5 break-all font-mono font-semibold text-orange-600">{loginUrl}</p>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div>
              <p className="font-semibold text-slate-500">User ID / Username</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-slate-900">{shareData.username}</p>
            </div>
            <div>
              <p className="font-semibold text-slate-500">Password</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                {shareData.password || '••••••'}
              </p>
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            Staff WhatsApp Number
          </label>
          <input
            type="tel"
            value={whatsappMobile}
            onChange={(e) => setWhatsappMobile(e.target.value)}
            placeholder="Enter 10-digit WhatsApp number"
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-semibold"
          />
        </div>

        <div className="flex flex-col gap-2.5">
          <a
            href={waUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            <MessageCircle className="h-4 w-4" />
            Share to Staff WhatsApp
          </a>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied!' : 'Copy Details'}
            </button>
            <a
              href={loginUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ExternalLink className="h-4 w-4" />
              Open Link
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
