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
import { getWhatsAppShareUrl } from '../lib/whatsapp';
import { printViaBluetooth, printViaBrowser, printViaUsbSerial } from '../lib/printer';
import { downloadInvoicePdf, shareInvoicePdfOnWhatsApp } from '../lib/invoicePdf';

export default function ReceiptModal({ bill, partner, lowStockWarnings = [], onClose, onBillUpdated }) {
  const [paperWidth, setPaperWidth] = useState(partner?.settings?.paperWidth || '80mm');
  const [printStatus, setPrintStatus] = useState('');
  const [printError, setPrintError] = useState('');

  if (!bill) return null;

  const currency = partner?.settings?.currencySymbol || '₹';

  async function trackPrint() {
    try {
      const res = await apiRequest(`/partner/bills/${bill._id}/print`, {
        method: 'PATCH',
        role: 'partner',
      });
      onBillUpdated?.(res.bill);
    } catch {
      // ignore tracking error
    }
  }

  async function handleWhatsAppShare() {
    const url = getWhatsAppShareUrl(bill, partner);
    window.open(url, '_blank', 'noopener,noreferrer');
    try {
      const res = await apiRequest(`/partner/bills/${bill._id}/share`, {
        method: 'PATCH',
        role: 'partner',
      });
      onBillUpdated?.(res.bill);
    } catch {
      // ignore tracking error
    }
  }

  async function handleWhatsAppPdfShare() {
    setPrintError('');
    const url = getWhatsAppShareUrl(bill, partner);
    const result = await shareInvoicePdfOnWhatsApp(bill, partner, url, false);
    if (result === 'downloaded-and-opened') {
      setPrintStatus(`Downloaded ${bill.invoiceNumber}.pdf & opened WhatsApp — attach the PDF in chat!`);
    } else if (result === 'shared-file') {
      setPrintStatus(`Shared ${bill.invoiceNumber}.pdf via WhatsApp!`);
    }
    try {
      const res = await apiRequest(`/partner/bills/${bill._id}/share`, {
        method: 'PATCH',
        role: 'partner',
      });
      onBillUpdated?.(res.bill);
    } catch {
      // ignore tracking error
    }
  }

  async function handleBrowserPrint() {
    setPrintError('');
    setPrintStatus('');
    try {
      printViaBrowser(bill, partner, paperWidth);
      await trackPrint();
      setPrintStatus(`Sent ${paperWidth} receipt to browser print dialog.`);
    } catch (err) {
      setPrintError(err.message);
    }
  }

  async function handleUsbPrint() {
    setPrintError('');
    setPrintStatus('');
    try {
      await printViaUsbSerial(bill, partner, paperWidth);
      await trackPrint();
      setPrintStatus(`Printed ${paperWidth} ESC/POS receipt via USB/Serial.`);
    } catch (err) {
      setPrintError(err.message);
    }
  }

  async function handleBluetoothPrint() {
    setPrintError('');
    setPrintStatus('');
    try {
      await printViaBluetooth(bill, partner, paperWidth);
      await trackPrint();
      setPrintStatus(`Printed ${paperWidth} ESC/POS receipt via Bluetooth.`);
    } catch (err) {
      setPrintError(err.message);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            <div>
              <h2 className="text-lg font-bold text-slate-900">Invoice {bill.invoiceNumber}</h2>
              <p className="text-xs text-slate-500">{formatDateTime(bill.createdAt)}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid flex-1 gap-5 overflow-y-auto p-5 md:grid-cols-2">
          {/* Thermal Receipt Preview */}
          <div className="flex flex-col items-center rounded-xl bg-slate-100 p-4">
            <div className="mb-3 flex items-center gap-2">
              <span className="text-xs font-medium text-slate-600">Receipt Width:</span>
              {['58mm', '80mm'].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setPaperWidth(w)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    paperWidth === w
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-700 border border-slate-300'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>

            <div
              className={`bg-white p-4 font-mono text-xs text-slate-900 shadow-sm border border-slate-200 ${
                paperWidth === '58mm' ? 'w-[220px]' : 'w-[300px]'
              }`}
            >
              <div className="text-center">
                <div className="text-sm font-bold">{partner?.restaurantName}</div>
                {partner?.address && <div className="text-[11px] text-slate-600">{partner.address}</div>}
                {partner?.mobile && <div className="text-[11px] text-slate-600">Ph: {partner.mobile}</div>}
                {partner?.settings?.receiptHeader && (
                  <div className="mt-1 text-[11px] italic">{partner.settings.receiptHeader}</div>
                )}
              </div>
              <div className="my-2 border-t border-dashed border-slate-400" />
              <div className="space-y-0.5 text-[11px]">
                <div>Inv: <span className="font-bold">{bill.invoiceNumber}</span></div>
                <div>Date: {formatDateTime(bill.createdAt)}</div>
                <div>Cust: {bill.customerMobile}</div>
              </div>
              <div className="my-2 border-t border-dashed border-slate-400" />
              <div className="space-y-1.5">
                {bill.items?.map((item, idx) => (
                  <div key={idx} className="flex justify-between gap-2">
                    <div>
                      <div className="font-semibold">{item.name}</div>
                      <div className="text-[10px] text-slate-500">
                        {item.quantity} x {formatCurrency(item.price, currency)}
                      </div>
                    </div>
                    <div className="font-semibold">{formatCurrency(item.lineTotal, currency)}</div>
                  </div>
                ))}
              </div>
              <div className="my-2 border-t border-dashed border-slate-400" />
              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatCurrency(bill.subtotal, currency)}</span>
                </div>
                {Number(bill.discountAmount) > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span>-{formatCurrency(bill.discountAmount, currency)}</span>
                  </div>
                )}
                {Number(bill.taxAmount) > 0 && (
                  <div className="flex justify-between">
                    <span>Tax ({bill.taxRate || 0}%)</span>
                    <span>{formatCurrency(bill.taxAmount, currency)}</span>
                  </div>
                )}
                {Number(bill.platformFee) > 0 && (
                  <div className="flex justify-between">
                    <span>Platform Fee</span>
                    <span>{formatCurrency(bill.platformFee, currency)}</span>
                  </div>
                )}
                <div className="my-1 border-t border-dashed border-slate-400" />
                <div className="flex justify-between text-sm font-bold">
                  <span>TOTAL</span>
                  <span>{formatCurrency(bill.totalAmount, currency)}</span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span>Payment</span>
                  <span>{bill.paymentMethod || 'CASH'}</span>
                </div>
              </div>
              <div className="my-2 border-t border-dashed border-slate-400" />
              <div className="text-center text-[11px]">
                {partner?.settings?.receiptFooter || 'Thank you! Visit Again!'}
              </div>
            </div>
          </div>

          {/* Sharing & Printing Actions */}
          <div className="flex flex-col justify-between gap-4">
            <div className="space-y-4">
              {lowStockWarnings.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <div className="font-semibold">Low Stock Warning</div>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5">
                    {lowStockWarnings.map((w) => (
                      <li key={w.productId}>
                        {w.name}: {w.remainingStock} left (alert at {w.lowStockThreshold})
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Option 1: WhatsApp */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                  Option 1: Share via WhatsApp
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Send invoice details directly to <span className="font-semibold">{bill.customerMobile}</span>.
                </p>
                <div className="mt-3 space-y-2">
                  <button
                    type="button"
                    onClick={handleWhatsAppShare}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 transition"
                  >
                    <MessageCircle className="h-5 w-5" />
                    Send Bill + Invoice Link on WhatsApp
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleWhatsAppPdfShare}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-white py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                    >
                      <FileText className="h-4 w-4" />
                      Share PDF File
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadInvoicePdf(bill, partner, false)}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-4 w-4" />
                      Download PDF
                    </button>
                  </div>
                </div>
              </div>

              {/* Option 2: Print Bill */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                  Option 2: Print Bill ({paperWidth})
                </div>
                <div className="mt-3 space-y-2">
                  <button
                    type="button"
                    onClick={handleBrowserPrint}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition"
                  >
                    <Printer className="h-4 w-4" />
                    Print Receipt (Browser / System)
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleUsbPrint}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                    >
                      <Usb className="h-4 w-4" />
                      USB / Serial
                    </button>
                    <button
                      type="button"
                      onClick={handleBluetoothPrint}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                    >
                      <Bluetooth className="h-4 w-4" />
                      Bluetooth
                    </button>
                  </div>
                </div>

                {printStatus && (
                  <p className="mt-2 text-xs font-medium text-emerald-700">{printStatus}</p>
                )}
                {printError && (
                  <p className="mt-2 text-xs font-medium text-rose-600">{printError}</p>
                )}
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
