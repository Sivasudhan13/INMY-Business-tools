import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export function formatCurrency(amount, symbol = '₹') {
  const num = Number(amount || 0);
  return `${symbol}${num.toFixed(2)}`;
}

export function formatDateTime(value) {
  if (!value) return '-';
  return new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function exportToExcel(sheets, filename = 'report.xlsx') {
  const wb = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const ws = XLSX.utils.json_to_sheet(sheet.rows || []);
    XLSX.utils.book_append_sheet(wb, ws, (sheet.name || 'Sheet1').slice(0, 31));
  }
  XLSX.writeFile(wb, filename);
}

export function exportToPDF({ title, subtitle, columns, rows, summaryLines = [], filename = 'report.pdf' }) {
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text(title, 14, 18);

  if (subtitle) {
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(subtitle, 14, 25);
    doc.setTextColor(0);
  }

  let startY = subtitle ? 32 : 26;

  if (summaryLines.length > 0) {
    doc.setFontSize(10);
    summaryLines.forEach((line, idx) => {
      doc.text(line, 14, startY + idx * 6);
    });
    startY += summaryLines.length * 6 + 4;
  }

  autoTable(doc, {
    startY,
    head: [columns],
    body: rows,
    styles: { fontSize: 9 },
    headStyles: { fillColor: [15, 23, 42] },
  });

  doc.save(filename);
}
