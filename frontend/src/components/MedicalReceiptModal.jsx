import { useState } from 'react';
import {
  Bluetooth,
  CheckCircle2,
  Download,
  FileText,
  MessageCircle,
  Printer,
  Usb,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatCurrency, formatDateTime } from '../lib/exportUtils';
import { printViaBluetooth, printViaUsbSerial } from '../lib/printer';
import { downloadInvoicePdf, shareInvoicePdfOnWhatsApp } from '../lib/invoicePdf';
import { getPublicInvoiceUrl } from '../lib/whatsapp';

function buildMedicalWhatsAppUrl(sale, partner) {
  const currency = partner?.settings?.currencySymbol || '₹';
  const cc = String(partner?.settings?.whatsappCountryCode || '91').replace(/\D/g, '');
  const rawDigits = String(sale.customerMobile || '').replace(/\D/g, '');
  const phone = rawDigits.length === 10 && cc ? `${cc}${rawDigits}` : rawDigits;

  const itemLines = (sale.items || []).map(
    (it, i) =>
      `${i + 1}. ${it.medicineName} (Batch: ${it.batchNumber}) x ${it.quantity} = ${currency}${Number(
        it.lineTotal
      ).toFixed(2)}`
  );

  const lines = [
    `*${partner?.restaurantName || 'Pharmacy'}*`,
    partner?.address ? partner.address : '',
    partner?.medicalDetails?.pharmacyLicenseNumber
      ? `DL: ${partner.medicalDetails.pharmacyLicenseNumber}`
      : '',
    partner?.gstin ? `GSTIN: ${partner.gstin}` : '',
    `Invoice: *${sale.invoiceNumber}*`,
    `Date: ${formatDateTime(sale.createdAt)}`,
    `Customer: ${sale.customerName || 'Customer'} (${sale.customerMobile})`,
    `--------------------------------`,
    ...itemLines,
    `--------------------------------`,
    `Subtotal: ${currency}${Number(sale.subtotal).toFixed(2)}`,
    Number(sale.discountAmount) > 0
      ? `Discount: -${currency}${Number(sale.discountAmount).toFixed(2)}`
      : '',
    `GST Included: ${currency}${Number(sale.gstTotal || 0).toFixed(2)}`,
    Number(sale.platformFee) > 0
      ? `Platform Fee: ${currency}${Number(sale.platformFee).toFixed(2)}`
      : '',
    `*Grand Total: ${currency}${Number(sale.totalAmount).toFixed(2)}*`,
    '',
    `View Invoice & Download PDF:`,
    getPublicInvoiceUrl(sale),
  ].filter((v) => v !== null && v !== undefined);

  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
}

function printMedicalHtml(sale, partner, format = '80mm') {
  const currency = partner?.settings?.currencySymbol || '₹';
  const isA4 = format === 'A4';
  const widthCss = isA4 ? '210mm' : format === '58mm' ? '58mm' : '80mm';

  const rows = (sale.items || [])
    .map(
      (it) => `
      <tr>
        <td style="padding:4px 2px;border-bottom:1px dotted #ccc;">
          <div style="font-weight:600;">${it.medicineName}</div>
          <div style="font-size:10px;color:#444;">Batch: ${it.batchNumber} | Exp: ${new Date(
            it.expiryDate
          ).toLocaleDateString('en-IN')}</div>
        </td>
        <td style="padding:4px 2px;text-align:center;border-bottom:1px dotted #ccc;">${it.quantity}</td>
        <td style="padding:4px 2px;text-align:right;border-bottom:1px dotted #ccc;">${currency}${Number(
          it.mrp
        ).toFixed(2)}</td>
        <td style="padding:4px 2px;text-align:right;border-bottom:1px dotted #ccc;font-weight:600;">${currency}${Number(
          it.lineTotal
        ).toFixed(2)}</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
  <html><head><meta charset="utf-8"/><title>${sale.invoiceNumber}</title>
  <style>
    @page { size: ${isA4 ? 'A4' : `${widthCss} auto`}; margin: ${isA4 ? '12mm' : '2mm'}; }
    body { width: ${isA4 ? '186mm' : widthCss}; margin: 0 auto; font-family: ${
      isA4 ? 'Arial, sans-serif' : "'Courier New', monospace"
    }; font-size: ${format === '58mm' ? '10px' : '12px'}; color: #000; }
    .center { text-align: center; }
    .hr { border-top: 1px dashed #000; margin: 6px 0; }
    table { width: 100%; border-collapse: collapse; }
    .row { display: flex; justify-content: space-between; margin: 2px 0; }
  </style></head>
  <body>
    <div class="center">
      <div style="font-size:16px;font-weight:700;">${partner?.restaurantName || 'Pharmacy'}</div>
      <div>${partner?.address || ''}</div>
      <div>Ph: ${partner?.mobile || ''} ${partner?.gstin ? `| GSTIN: ${partner.gstin}` : ''}</div>
      ${
        partner?.medicalDetails?.pharmacyLicenseNumber
          ? `<div>DL No: ${partner.medicalDetails.pharmacyLicenseNumber}</div>`
          : ''
      }
    </div>
    <div class="hr"></div>
    <div class="row"><span>Invoice: <b>${sale.invoiceNumber}</b></span><span>${formatDateTime(
      sale.createdAt
    )}</span></div>
    <div>Customer: ${sale.customerName || 'Walk-in'} (${sale.customerMobile})</div>
    <div class="hr"></div>
    <table>
      <thead><tr style="border-bottom:1px solid #000;">
        <th style="text-align:left;">Medicine / Batch / Exp</th>
        <th>Qty</th>
        <th style="text-align:right;">MRP</th>
        <th style="text-align:right;">Amt</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="hr"></div>
    <div class="row"><span>Subtotal</span><span>${currency}${Number(sale.subtotal).toFixed(2)}</span></div>
    ${
      Number(sale.discountAmount) > 0
        ? `<div class="row"><span>Discount</span><span>-${currency}${Number(
            sale.discountAmount
          ).toFixed(2)}</span></div>`
        : ''
    }
    <div class="row"><span>GST (Incl.)</span><span>${currency}${Number(sale.gstTotal || 0).toFixed(
      2
    )}</span></div>
    <div class="row" style="font-size:14px;font-weight:700;"><span>GRAND TOTAL</span><span>${currency}${Number(
      sale.totalAmount
    ).toFixed(2)}</span></div>
    <div class="row"><span>Paid (${sale.paymentMethod})</span><span>${currency}${Number(
      sale.paidAmount
    ).toFixed(2)}</span></div>
    <div class="hr"></div>
    <div class="center">${partner?.settings?.receiptFooter || 'Get Well Soon!'}</div>
    <script>window.onload=function(){window.print();setTimeout(function(){window.close();},300);}</script>
  </body></html>`;

  const win = window.open('', '_blank', 'width=680,height=760');
  if (!win) throw new Error('Popup blocked. Please allow popups to print.');
  win.document.open();
  win.document.write(html);
  win.document.close();
}

export default function MedicalReceiptModal({ sale, partner, onClose }) {
  const [format, setFormat] = useState(partner?.settings?.paperWidth || '80mm');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!sale) return null;
  const currency = partner?.settings?.currencySymbol || '₹';

  const mappedBillForEscPos = {
    invoiceNumber: sale.invoiceNumber,
    createdAt: sale.createdAt,
    customerMobile: sale.customerMobile,
    subtotal: sale.subtotal,
    discountAmount: sale.discountAmount,
    taxRate: 0,
    taxAmount: 0,
    totalAmount: sale.totalAmount,
    paymentMethod: sale.paymentMethod,
    items: (sale.items || []).map((i) => ({
      name: `${i.medicineName} (${i.batchNumber})`,
      quantity: i.quantity,
      price: i.sellingPrice,
      lineTotal: i.lineTotal,
    })),
  };

  async function handleWhatsApp() {
    window.open(buildMedicalWhatsAppUrl(sale, partner), '_blank', 'noopener,noreferrer');
    try {
      await apiRequest(`/medical/sales/${sale._id}/share`, { method: 'PATCH', role: 'partner' });
    } catch {
      // ignore
    }
  }

  async function handleWhatsAppPdf() {
    const url = buildMedicalWhatsAppUrl(sale, partner);
    const result = await shareInvoicePdfOnWhatsApp(sale, partner, url, true);
    if (result === 'downloaded-and-opened') {
      setStatusMsg(`Downloaded ${sale.invoiceNumber}.pdf & opened WhatsApp — attach the PDF in chat!`);
    } else if (result === 'shared-file') {
      setStatusMsg(`Shared ${sale.invoiceNumber}.pdf via WhatsApp!`);
    }
    try {
      await apiRequest(`/medical/sales/${sale._id}/share`, { method: 'PATCH', role: 'partner' });
    } catch {
      // ignore
    }
  }

  async function handleBrowserPrint() {
    setErrorMsg('');
    setStatusMsg('');
    try {
      printMedicalHtml(sale, partner, format);
      await apiRequest(`/medical/sales/${sale._id}/print`, { method: 'PATCH', role: 'partner' });
      setStatusMsg(`Sent ${format} pharmacy invoice to print.`);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleUsb() {
    setErrorMsg('');
    try {
      await printViaUsbSerial(mappedBillForEscPos, partner, format === '58mm' ? '58mm' : '80mm');
      setStatusMsg('Printed via USB/Serial thermal printer.');
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleBluetooth() {
    setErrorMsg('');
    try {
      await printViaBluetooth(mappedBillForEscPos, partner, format === '58mm' ? '58mm' : '80mm');
      setStatusMsg('Printed via Bluetooth thermal printer.');
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-6 w-6 text-teal-600" />
            <div>
              <h2 className="text-lg font-bold text-slate-900">Pharmacy Invoice {sale.invoiceNumber}</h2>
              <p className="text-xs text-slate-500">{formatDateTime(sale.createdAt)}</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid flex-1 gap-5 overflow-y-auto p-5 md:grid-cols-2">
          <div className="rounded-xl bg-slate-100 p-4">
            <div className="mb-3 flex items-center justify-center gap-2">
              {['58mm', '80mm', 'A4'].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFormat(f)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                    format === f ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 border border-slate-300'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            <div className="mx-auto max-w-[320px] border border-slate-200 bg-white p-4 font-mono text-xs text-slate-900">
              <div className="text-center">
                <div className="text-sm font-bold">{partner?.restaurantName}</div>
                <div className="text-[10px] text-slate-500">{partner?.address}</div>
                {partner?.medicalDetails?.pharmacyLicenseNumber && (
                  <div className="text-[10px]">DL: {partner.medicalDetails.pharmacyLicenseNumber}</div>
                )}
                {partner?.gstin && <div className="text-[10px]">GSTIN: {partner.gstin}</div>}
              </div>
              <div className="my-2 border-t border-dashed border-slate-400" />
              <div className="text-[11px]">
                <div>Inv: <span className="font-bold">{sale.invoiceNumber}</span></div>
                <div>Patient: {sale.customerName} ({sale.customerMobile})</div>
              </div>
              <div className="my-2 border-t border-dashed border-slate-400" />
              <div className="space-y-1.5">
                {(sale.items || []).map((it, idx) => (
                  <div key={idx} className="flex justify-between gap-2">
                    <div>
                      <div className="font-semibold">{it.medicineName}</div>
                      <div className="text-[10px] text-slate-500">
                        Batch: {it.batchNumber} • Exp: {new Date(it.expiryDate).toLocaleDateString('en-IN')}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {it.quantity} x {formatCurrency(it.sellingPrice, currency)} (MRP {formatCurrency(it.mrp, currency)})
                      </div>
                    </div>
                    <div className="font-semibold">{formatCurrency(it.lineTotal, currency)}</div>
                  </div>
                ))}
              </div>
              <div className="my-2 border-t border-dashed border-slate-400" />
              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatCurrency(sale.subtotal, currency)}</span>
                </div>
                {Number(sale.discountAmount) > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span>-{formatCurrency(sale.discountAmount, currency)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>GST (Incl.)</span>
                  <span>{formatCurrency(sale.gstTotal, currency)}</span>
                </div>
                {Number(sale.platformFee) > 0 && (
                  <div className="flex justify-between">
                    <span>Platform Fee</span>
                    <span>{formatCurrency(sale.platformFee, currency)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold pt-1 border-t border-dashed border-slate-400">
                  <span>TOTAL</span>
                  <span>{formatCurrency(sale.totalAmount, currency)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-2">
                <div className="text-xs font-semibold uppercase text-emerald-800">Option A: WhatsApp Bill</div>
                <button
                  type="button"
                  onClick={handleWhatsApp}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-5 w-5" />
                  Send Bill + Invoice Link on WhatsApp
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleWhatsAppPdf}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-white py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                  >
                    <FileText className="h-4 w-4" />
                    Share PDF File
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadInvoicePdf(sale, partner, true)}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-4 w-4" />
                    Download PDF
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                <div className="text-xs font-semibold uppercase text-slate-700">
                  Option B: Print Bill ({format})
                </div>
                <button
                  type="button"
                  onClick={handleBrowserPrint}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  <Printer className="h-4 w-4" />
                  Print ({format})
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleUsb}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold"
                  >
                    <Usb className="h-4 w-4" />
                    USB / Serial
                  </button>
                  <button
                    type="button"
                    onClick={handleBluetooth}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold"
                  >
                    <Bluetooth className="h-4 w-4" />
                    Bluetooth
                  </button>
                </div>
                {statusMsg && <p className="text-xs font-medium text-emerald-700">{statusMsg}</p>}
                {errorMsg && <p className="text-xs font-medium text-rose-600">{errorMsg}</p>}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl border border-slate-300 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Done / New Bill
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
