import { useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, X } from 'lucide-react';

export function getPartnerLoginUrl(businessType = 'restaurant') {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const path =
    businessType === 'medical'
      ? '/partner/pharmacy/login'
      : `/partner/${businessType || 'restaurant'}/login`;
  return `${origin}${path}`;
}

export function formatWhatsAppPhone(mobile = '') {
  const digits = String(mobile).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildPartnerShareMessage({
  restaurantName,
  ownerName,
  businessType,
  username,
  password,
}) {
  const loginUrl = getPartnerLoginUrl(businessType);
  const lines = [
    `*Welcome to INMY Business Tools!*`,
    restaurantName ? `Shop: *${restaurantName}*` : '',
    ownerName ? `Owner: ${ownerName}` : '',
    ``,
    `*Portal Login Link:*`,
    loginUrl,
    ``,
    `*Login Credentials:*`,
    `Username: *${username}*`,
    password ? `Password: *${password}*` : `Password: (Use your registered password)`,
    ``,
    `Open the link above and enter your Username & Password to access your POS & Billing Dashboard.`,
  ].filter((line) => line !== null && line !== undefined);
  return lines.join('\n');
}

export default function PartnerShareModal({ shareData, onClose }) {
  const [copied, setCopied] = useState(false);

  if (!shareData) return null;

  const loginUrl = getPartnerLoginUrl(shareData.businessType);
  const message = buildPartnerShareMessage(shareData);
  const waPhone = formatWhatsAppPhone(shareData.mobile);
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
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
              Partner Portal Ready
            </span>
            <h3 className="mt-1.5 text-lg font-bold text-slate-900">
              {shareData.restaurantName || 'Partner Credentials'}
            </h3>
            <p className="text-xs text-slate-500">
              Share the direct login link &amp; credentials with the partner on WhatsApp.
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

        <div className="mt-4 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
          <div>
            <p className="font-semibold text-slate-500">Login Link</p>
            <p className="mt-0.5 break-all font-mono font-semibold text-orange-600">{loginUrl}</p>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div>
              <p className="font-semibold text-slate-500">Username</p>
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

        <div className="mt-5 flex flex-col gap-2.5">
          <a
            href={waUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            <MessageCircle className="h-4 w-4" />
            Share to Partner WhatsApp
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
