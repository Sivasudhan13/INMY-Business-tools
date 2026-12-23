import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Download, Printer, Receipt } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { buildBillPdfDoc } from '../../lib/invoicePdf';

export default function PublicInvoicePage() {
  const { invoiceId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const res = await apiRequest(`/public/invoice/${encodeURIComponent(invoiceId || '')}`, {
          role: 'public',
        });
        if (active) setData(res);
      } catch (err) {
        if (active) setError(err.message || 'Invoice not found');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [invoiceId]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="text-sm font-semibold text-slate-500">Loading invoice...</div>
      </div>
    );
  }

  if (error || !data?.invoice) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <Receipt className="mx-auto h-10 w-10 text-slate-400" />
          <h1 className="mt-3 text-lg font-bold text-slate-900">Invoice Not Found</h1>
          <p className="mt-1 text-sm text-slate-500">
            {error || `No invoice matched "${invoiceId}".`}
          </p>
        </div>
      </div>
    );
  }

  const { invoice, partner, isMedical } = data;
  const currency = partner?.settings?.currencySymbol || '₹';
  const dateStr = new Date(invoice.createdAt || Date.now()).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  function handleDownloadPdf() {
    const doc = buildBillPdfDoc(invoice, partner, isMedical);
    doc.save(`${invoice.invoiceNumber || 'invoice'}.pdf`);
  }

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-xl">
        {/* Actions */}
        <div className="mb-4 flex items-center justify-between gap-2 print:hidden">
          <div className="text-xs font-bold uppercase tracking-wider text-orange-600">
            INMY Digital Invoice
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" /> Download PDF
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" /> Print
            </button>
          </div>
        </div>

        {/* Invoice Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm print:border-0 print:shadow-none">
          <div className="border-b border-slate-200 pb-4 text-center">
            <h1 className="text-xl font-extrabold text-slate-900">
              {partner?.restaurantName || 'INMY Business'}
            </h1>
            {partner?.serviceType && (
              <p className="text-xs font-semibold text-orange-600">{partner.serviceType}</p>
            )}
            {partner?.address && <p className="mt-1 text-xs text-slate-500">{partner.address}</p>}
            <p className="mt-0.5 text-xs text-slate-500">
              {[
                partner?.mobile ? `Ph: ${partner.mobile}` : '',
                partner?.gstin ? `GSTIN: ${partner.gstin}` : '',
                isMedical && partner?.medicalDetails?.pharmacyLicenseNumber
                  ? `DL: ${partner.medicalDetails.pharmacyLicenseNumber}`
                  : '',
                !isMedical && partner?.restaurantDetails?.fssaiNumber
                  ? `FSSAI: ${partner.restaurantDetails.fssaiNumber}`
                  : '',
              ]
                .filter(Boolean)
                .join(' • ')}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 border-b border-slate-200 py-4 text-xs">
            <div>
              <p className="text-slate-400 font-semibold">INVOICE NUMBER</p>
              <p className="mt-0.5 font-mono text-sm font-extrabold text-slate-900">
                {invoice.invoiceNumber}
              </p>
              <p className="mt-2 text-slate-400 font-semibold">DATE &amp; TIME</p>
              <p className="mt-0.5 font-medium text-slate-700">{dateStr}</p>
            </div>
            <div className="text-right">
              <p className="text-slate-400 font-semibold">BILLED TO</p>
              <p className="mt-0.5 font-bold text-slate-900">
                {invoice.customerName || 'Walk-in Customer'}
              </p>
              {invoice.customerMobile && (
                <p className="text-slate-600">{invoice.customerMobile}</p>
              )}
              <p className="mt-2 text-slate-400 font-semibold">PAYMENT</p>
              <p className="mt-0.5 font-bold text-emerald-700">
                {invoice.paymentMethod || 'CASH'}
              </p>
            </div>
          </div>

          {/* Items */}
          <div className="py-4">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-2 font-semibold">Item</th>
                  <th className="pb-2 text-center font-semibold">Qty</th>
                  <th className="pb-2 text-right font-semibold">Rate</th>
                  <th className="pb-2 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(invoice.items || []).map((it, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5 pr-2 font-semibold text-slate-900">
                      {isMedical ? it.medicineName : it.name}
                      {isMedical && it.batchNumber && (
                        <div className="text-[10px] font-normal text-slate-500">
                          Batch: {it.batchNumber}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 text-center text-slate-700">{it.quantity}</td>
                    <td className="py-2.5 text-right text-slate-700">
                      {currency}
                      {Number(isMedical ? it.sellingPrice : it.price || 0).toFixed(2)}
                    </td>
                    <td className="py-2.5 text-right font-bold text-slate-900">
                      {currency}
                      {Number(it.lineTotal || 0).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="space-y-1.5 border-t border-slate-200 pt-4 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>
                {currency}
                {Number(invoice.subtotal || 0).toFixed(2)}
              </span>
            </div>
            {Number(invoice.discountAmount) > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span>
                  -{currency}
                  {Number(invoice.discountAmount).toFixed(2)}
                </span>
              </div>
            )}
            {Number(invoice.taxAmount) > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Tax ({invoice.taxRate || 0}%)</span>
                <span>
                  {currency}
                  {Number(invoice.taxAmount).toFixed(2)}
                </span>
              </div>
            )}
            {Number(invoice.platformFee) > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Platform Fee</span>
                <span>
                  {currency}
                  {Number(invoice.platformFee).toFixed(2)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-slate-900">
              <span>Grand Total</span>
              <span className="text-orange-600">
                {currency}
                {Number(invoice.totalAmount || 0).toFixed(2)}
              </span>
            </div>
          </div>

          <div className="mt-6 border-t border-dashed border-slate-200 pt-4 text-center text-[11px] text-slate-500">
            {partner?.settings?.receiptFooter || 'Thank you for your business!'}
            <div className="mt-1 text-[10px] text-slate-400">Powered by INMY Business Tools</div>
          </div>
        </div>
      </div>
    </div>
  );
}
