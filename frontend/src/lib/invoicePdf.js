import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

function formatMoney(amount, symbol = '₹') {
  const prefix = symbol === '₹' ? 'Rs.' : symbol;
  return `${prefix}${Number(amount || 0).toFixed(2)}`;
}

export function buildBillPdfDoc(bill, partner, isMedical = false) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const currency = partner?.settings?.currencySymbol || '₹';
  const dateStr = new Date(bill.createdAt || Date.now()).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  // Header
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(partner?.restaurantName || 'INMY Business', 14, 18);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(90);
  let y = 24;
  if (partner?.serviceType) {
    doc.text(partner.serviceType, 14, y);
    y += 5;
  }
  if (partner?.address) {
    doc.text(partner.address, 14, y);
    y += 5;
  }
  const contactLine = [
    partner?.mobile ? `Ph: ${partner.mobile}` : '',
    partner?.gstin ? `GSTIN: ${partner.gstin}` : '',
    isMedical && partner?.medicalDetails?.pharmacyLicenseNumber
      ? `DL: ${partner.medicalDetails.pharmacyLicenseNumber}`
      : '',
  ]
    .filter(Boolean)
    .join('  |  ');
  if (contactLine) {
    doc.text(contactLine, 14, y);
    y += 5;
  }

  // Invoice Meta Box
  doc.setTextColor(0);
  doc.setDrawColor(220);
  doc.line(14, y + 2, 196, y + 2);
  y += 9;

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(`INVOICE: ${bill.invoiceNumber}`, 14, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Date: ${dateStr}`, 196, y, { align: 'right' });
  y += 6;

  const custLine = [
    bill.customerName ? `Customer: ${bill.customerName}` : '',
    `Mobile: ${bill.customerMobile}`,
    `Payment: ${bill.paymentMethod || 'CASH'}`,
  ]
    .filter(Boolean)
    .join('   |   ');
  doc.text(custLine, 14, y);
  y += 6;

  if (bill.jobDetails) {
    doc.text(`Job / Details: ${bill.jobDetails}`, 14, y);
    y += 6;
  }

  // Items Table
  const columns = isMedical
    ? ['#', 'Medicine', 'Batch / Exp', 'Qty', 'MRP', 'Rate', 'Total']
    : ['#', 'Item / Service', 'Unit', 'Qty', 'Price', 'Total'];

  const rows = (bill.items || []).map((it, idx) => {
    if (isMedical) {
      const exp = it.expiryDate ? new Date(it.expiryDate).toLocaleDateString('en-IN') : '-';
      return [
        idx + 1,
        it.medicineName,
        `${it.batchNumber || '-'} (${exp})`,
        it.quantity,
        formatMoney(it.mrp, currency),
        formatMoney(it.sellingPrice, currency),
        formatMoney(it.lineTotal, currency),
      ];
    }
    return [
      idx + 1,
      it.name,
      it.unit || 'pcs',
      it.quantity,
      formatMoney(it.price, currency),
      formatMoney(it.lineTotal, currency),
    ];
  });

  autoTable(doc, {
    startY: y + 2,
    head: [columns],
    body: rows,
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 23, 42] },
  });

  let finalY = (doc.lastAutoTable?.finalY || y + 20) + 8;

  // Totals
  doc.setFontSize(10);
  doc.text(`Subtotal: ${formatMoney(bill.subtotal, currency)}`, 196, finalY, { align: 'right' });
  finalY += 6;

  if (Number(bill.discountAmount) > 0) {
    doc.text(`Discount: -${formatMoney(bill.discountAmount, currency)}`, 196, finalY, {
      align: 'right',
    });
    finalY += 6;
  }

  const taxVal = isMedical ? bill.gstTotal : bill.taxAmount;
  if (Number(taxVal) > 0) {
    doc.text(
      `${isMedical ? 'GST (Incl.)' : `Tax (${bill.taxRate || 0}%)`}: ${formatMoney(taxVal, currency)}`,
      196,
      finalY,
      { align: 'right' }
    );
    finalY += 6;
  }

  if (Number(bill.platformFee) > 0) {
    doc.text(`Platform Fee: ${formatMoney(bill.platformFee, currency)}`, 196, finalY, {
      align: 'right',
    });
    finalY += 6;
  }

  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(`GRAND TOTAL: ${formatMoney(bill.totalAmount, currency)}`, 196, finalY + 2, {
    align: 'right',
  });

  finalY += 14;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100);
  if (partner?.termsAndConditions) {
    doc.text(`Terms: ${partner.termsAndConditions}`, 14, finalY);
    finalY += 5;
  }
  doc.text(partner?.settings?.receiptFooter || 'Thank you for your business!', 105, finalY + 4, {
    align: 'center',
  });

  return doc;
}

export function downloadInvoicePdf(bill, partner, isMedical = false) {
  const doc = buildBillPdfDoc(bill, partner, isMedical);
  const filename = `${bill.invoiceNumber || 'invoice'}.pdf`;
  doc.save(filename);
  return filename;
}

async function uploadPdfBlobToCloud(pdfBlob, filename) {
  try {
    const fd = new FormData();
    fd.append('pdf', new File([pdfBlob], filename, { type: 'application/pdf' }));
    const res = await fetch('/api/subscriptions/upload-bill-pdf', {
      method: 'POST',
      body: fd,
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.pdfUrl) return null;
    return `${window.location.origin}${data.pdfUrl}`;
  } catch {
    return null;
  }
}

function appendPdfLinkToWhatsAppUrl(whatsappUrl, fullPdfUrl) {
  if (!fullPdfUrl) return whatsappUrl;
  try {
    const u = new URL(whatsappUrl);
    const prevText = u.searchParams.get('text') || '';
    u.searchParams.set('text', `${prevText}\n\n📄 *Download Bill PDF:* ${fullPdfUrl}`);
    return u.toString();
  } catch {
    return `${whatsappUrl}%0A%0A${encodeURIComponent(`📄 Download Bill PDF: ${fullPdfUrl}`)}`;
  }
}

export async function shareInvoicePdfOnWhatsApp(bill, partner, whatsappUrl, isMedical = false) {
  const doc = buildBillPdfDoc(bill, partner, isMedical);
  const filename = `${bill.invoiceNumber || 'invoice'}.pdf`;
  const pdfBlob = doc.output('blob');
  const pdfFile = new File([pdfBlob], filename, { type: 'application/pdf' });

  // Use native file share on Mobile / supported browsers (sends actual PDF to WhatsApp)
  if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
    try {
      await navigator.share({
        title: `Invoice ${bill.invoiceNumber}`,
        text: `Invoice ${bill.invoiceNumber} from ${partner?.restaurantName || 'INMY'}`,
        files: [pdfFile],
      });
      return 'shared-file';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
    }
  }

  // Desktop fallback: upload PDF to cloud (for clickable PDF link) + download PDF + open WhatsApp chat
  const cloudUrl = await uploadPdfBlobToCloud(pdfBlob, filename);
  const finalUrl = appendPdfLinkToWhatsAppUrl(whatsappUrl, cloudUrl);
  doc.save(filename);
  window.open(finalUrl, '_blank', 'noopener,noreferrer');
  return 'downloaded-and-opened';
}

export async function shareRegistrationReceiptPdfOnWhatsApp(shop, staff) {
  const doc = new jsPDF({ unit: 'mm', format: 'a5' });
  const receiptNo = shop?.billingInfo?.registrationReceiptNumber || 'REG-001';
  const regFee = Number(shop?.billingInfo?.registrationFee || 1000).toFixed(2);

  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('INMY Business Tools', 14, 18);
  doc.setFontSize(10);
  doc.text(`Receipt #: ${receiptNo}`, 134, 18, { align: 'right' });

  doc.setLineWidth(0.3);
  doc.line(14, 23, 134, 23);

  doc.setFontSize(12);
  doc.text('REGISTRATION RECEIPT', 14, 32);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  const rows = [
    ['Shop Name:', shop.restaurantName || '-'],
    ['Owner Name:', shop.ownerName || '-'],
    ['Mobile:', shop.mobile || '-'],
    ['Username:', `@${shop.username || '-'}`],
    ['Plan:', shop.billingInfo?.planName || 'Basic'],
    ['First Month Offer:', '1 Month FREE (30 Days Validity)'],
    ['Registered By:', `${staff?.name || 'INMY Staff'} (${staff?.mobile || ''})`],
  ];
  let y = 42;
  rows.forEach(([label, val]) => {
    doc.setFont('helvetica', 'bold');
    doc.text(label, 14, y);
    doc.setFont('helvetica', 'normal');
    doc.text(String(val), 55, y);
    y += 8;
  });

  doc.line(14, y + 2, 134, y + 2);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(`Registration Fee Paid: Rs. ${regFee}`, 14, y + 11);

  const filename = `${receiptNo}.pdf`;
  const pdfBlob = doc.output('blob');
  const pdfFile = new File([pdfBlob], filename, { type: 'application/pdf' });

  if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
    try {
      await navigator.share({
        title: `Registration Receipt ${receiptNo}`,
        text: `INMY Business Registration Receipt for ${shop.restaurantName}`,
        files: [pdfFile],
      });
      return 'shared-file';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
    }
  }

  const cloudUrl = await uploadPdfBlobToCloud(pdfBlob, filename);
  const phone = `91${String(shop.mobile || '').replace(/\D/g, '').slice(-10)}`;
  const msg = [
    `INMY Business Registration Receipt`,
    `Receipt #: ${receiptNo}`,
    `Shop: ${shop.restaurantName}`,
    `Owner: ${shop.ownerName}`,
    `Username: ${shop.username}`,
    `Registration Fee Paid: ₹${regFee}`,
    `Offer: 1 Month FREE (30 Days Validity)`,
    `Registered By: ${staff?.name || 'INMY Staff'} (${staff?.mobile || ''})`,
    ...(cloudUrl ? [`\n📄 Download Receipt PDF: ${cloudUrl}`] : []),
  ].join('\n');

  doc.save(filename);
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  return 'downloaded-and-opened';
}

export function downloadSalarySlipPdf(emp, partner, tenureLabel, currency = '₹') {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const presentPay =
    (emp.attendanceDays || 0) * (emp.perDayPay || 0) +
    (emp.halfDays || 0) * ((emp.perDayPay || 0) / 2);
  const leaveDeduct = (emp.leavesTaken || 0) * (emp.leaveDeductionPerDay || 0);
  const netSal = Math.max(
    0,
    (emp.salary || 0) + (emp.bonus || 0) + presentPay - leaveDeduct - (emp.deductions || 0)
  );

  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(partner?.restaurantName || 'INMY Business', 14, 18);
  doc.setFontSize(12);
  doc.text('EMPLOYEE SALARY SLIP', 196, 18, { align: 'right' });

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(80);
  doc.text(partner?.address || '', 14, 24);
  doc.line(14, 28, 196, 28);

  doc.setTextColor(0);
  doc.text(`Employee Name: ${emp.name}`, 14, 36);
  doc.text(`Role / Dept: ${emp.role} (${emp.department || 'Operations'})`, 14, 42);
  doc.text(`Working Duration: ${tenureLabel}`, 14, 48);
  doc.text(
    `Attendance: ${emp.attendanceDays || 0} Present, ${emp.halfDays || 0} Half Day, ${emp.leavesTaken || 0} Leaves`,
    14,
    54
  );

  autoTable(doc, {
    startY: 62,
    head: [['Component', 'Type', 'Amount']],
    body: [
      ['Monthly Base Salary', 'Earnings', formatMoney(emp.salary || 0, currency)],
      ['Present & Half-Day Pay', 'Earnings', formatMoney(presentPay, currency)],
      ['Bonus / Incentive', 'Earnings', formatMoney(emp.bonus || 0, currency)],
      ['Leave Deductions', 'Deduction', `-${formatMoney(leaveDeduct, currency)}`],
      ['Other Deductions', 'Deduction', `-${formatMoney(emp.deductions || 0, currency)}`],
    ],
    styles: { fontSize: 10 },
    headStyles: { fillColor: [15, 23, 42] },
  });

  const finalY = (doc.lastAutoTable?.finalY || 110) + 10;
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(`NET PAYABLE SALARY: ${formatMoney(netSal, currency)}`, 196, finalY, { align: 'right' });

  doc.save(`salary-slip-${emp.name.replace(/\s+/g, '-').toLowerCase()}.pdf`);
}

export function downloadSalaryReceiptPdf(payout, partner, currency = '₹') {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const paidDateStr = payout.paidDate
    ? new Date(payout.paidDate).toLocaleDateString('en-IN')
    : new Date().toLocaleDateString('en-IN');

  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(partner?.restaurantName || 'INMY Business', 14, 18);
  doc.setFontSize(12);
  doc.text('SALARY PAYMENT RECEIPT', 196, 18, { align: 'right' });

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(80);
  doc.text(partner?.address || '', 14, 24);
  doc.line(14, 28, 196, 28);

  doc.setTextColor(0);
  doc.text(`Receipt No: ${payout.receiptNumber}`, 14, 36);
  doc.text(`Paid Date: ${paidDateStr}`, 196, 36, { align: 'right' });
  doc.text(`Employee Name: ${payout.employeeName}`, 14, 44);
  if (payout.role) doc.text(`Role: ${payout.role}`, 14, 50);
  doc.text(`Salary Month: ${payout.monthLabel}`, 14, 56);

  autoTable(doc, {
    startY: 64,
    head: [['Description', 'Payment Method', 'Ref / UTR No', 'Amount Paid']],
    body: [
      [
        `Salary Paid (${payout.monthLabel})`,
        payout.paymentMethod || 'CASH',
        payout.referenceNo || '-',
        formatMoney(payout.amountPaid || 0, currency),
      ],
    ],
    styles: { fontSize: 10 },
    headStyles: { fillColor: [15, 23, 42] },
  });

  const finalY = (doc.lastAutoTable?.finalY || 95) + 10;
  if (payout.notes) {
    doc.setFontSize(9);
    doc.setTextColor(80);
    doc.text(`Notes: ${payout.notes}`, 14, finalY);
  }
  doc.setTextColor(0);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(`TOTAL PAID: ${formatMoney(payout.amountPaid || 0, currency)}`, 196, finalY + 8, { align: 'right' });
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('Authorized Signature', 14, finalY + 22);
  doc.text('Employee Signature', 196, finalY + 22, { align: 'right' });

  doc.save(`salary-receipt-${payout.receiptNumber}.pdf`);
}
