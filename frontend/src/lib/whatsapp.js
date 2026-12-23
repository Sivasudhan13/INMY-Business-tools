export function getPublicInvoiceUrl(bill) {
  const id = encodeURIComponent(bill?.invoiceNumber || bill?._id || '');
  const base =
    import.meta.env.VITE_PUBLIC_INVOICE_BASE_URL ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://inmy.businesstools');
  return `${String(base).replace(/\/+$/, '')}/invoice/${id}`;
}

export function buildWhatsAppBillText(bill, partner) {
  const currency = partner?.settings?.currencySymbol || '₹';
  const restaurantName = partner?.restaurantName || 'Restaurant';
  const dateStr = new Date(bill.createdAt || Date.now()).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const itemLines = (bill.items || []).map(
    (item, idx) =>
      `${idx + 1}. ${item.name} x ${item.quantity} = ${currency}${Number(item.lineTotal).toFixed(2)}`
  );

  const lines = [
    `*${restaurantName}*`,
    `Invoice: *${bill.invoiceNumber}*`,
    `Date: ${dateStr}`,
    `--------------------------------`,
    ...itemLines,
    `--------------------------------`,
    `Subtotal: ${currency}${Number(bill.subtotal).toFixed(2)}`,
  ];

  if (Number(bill.discountAmount) > 0) {
    lines.push(`Discount: -${currency}${Number(bill.discountAmount).toFixed(2)}`);
  }
  if (Number(bill.taxAmount) > 0) {
    lines.push(`Tax (${bill.taxRate || 0}%): ${currency}${Number(bill.taxAmount).toFixed(2)}`);
  }
  if (Number(bill.platformFee) > 0) {
    lines.push(`Platform Fee: ${currency}${Number(bill.platformFee).toFixed(2)}`);
  }

  lines.push(`*Total: ${currency}${Number(bill.totalAmount).toFixed(2)}*`);
  lines.push(`Payment: ${bill.paymentMethod || 'CASH'}`);

  const invoiceUrl = getPublicInvoiceUrl(bill);
  lines.push('');
  lines.push(`View Invoice & Download PDF:`);
  lines.push(invoiceUrl);

  if (partner?.settings?.receiptFooter) {
    lines.push('');
    lines.push(partner.settings.receiptFooter);
  }

  return lines.join('\n');
}

export function getWhatsAppShareUrl(bill, partner) {
  const rawDigits = String(bill.customerMobile || '').replace(/\D/g, '');
  const cc = String(partner?.settings?.whatsappCountryCode || '91').replace(/\D/g, '');
  const phone = rawDigits.length === 10 && cc ? `${cc}${rawDigits}` : rawDigits;
  const text = encodeURIComponent(buildWhatsAppBillText(bill, partner));
  return `https://wa.me/${phone}?text=${text}`;
}
