import { useEffect, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  CheckSquare,
  Download,
  FileText,
  GripVertical,
  MessageCircle,
  PhoneCall,
  Plus,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import ProductBillingHistoryPanel from '../../components/ProductBillingHistoryPanel';

const AVAILABLE_MODULES = [
  { key: 'CRM', label: 'CRM', desc: 'Customer profiles, Khata / credit tracking & reminders' },
  { key: 'ERP', label: 'ERP', desc: 'Stock, suppliers, purchases, expenses & staff payroll' },
  { key: 'Billing', label: 'Billing / POS', desc: 'Fast POS billing, GST tax invoices & WhatsApp share' },
  { key: 'ProductDisplay', label: 'Product Display', desc: 'Product catalog, categories, images & pricing' },
  { key: 'Ordering', label: 'Ordering', desc: 'Table / quick order flow & order status tracking' },
];

const DEFAULT_TERMS = [
  '1. Free Service Period (1 Year): Full software service including Backend, Frontend, and Hosting is provided FREE for 1 (one) year from the date of deployment.',
  '2. Annual Maintenance & Server Charges (After 1 Year): After the 1-year free period, a base maintenance charge of ₹3,500/year applies. This amount is NOT fixed and may vary based on actual server cost, backend cost, maintenance cost, and operational charges.',
  '3. New Feature Additions: Any new feature or customization requested after project handover will be billed separately according to feature scope and development effort.',
  '4. Source Code & Files Policy: Software source code, architecture, and project files belong solely to InMySolution and will NOT be shared or handed over to any client or third party.',
  '5. Support & Escalation: For any website or software issues, the client must contact the assigned Responsible INMY Staff, who will coordinate with InMySolution for resolution.',
].join('\n');

const DEFAULT_PRIVACY = [
  '• Client business data, customer records, and billing data are stored securely on cloud infrastructure and used strictly for operating the client’s application.',
  '• InMySolution does not sell or share client business data with unauthorized third parties.',
  '• Access credentials must be kept confidential by the client.',
].join('\n');

function generateInvoiceNo() {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `INMY-SW-${ymd}-${rand}`;
}

export default function InMyProductBilling({ role = 'inmy_manager' }) {
  const { inmyStaff } = useAuth();
  const isStaffMode = role === 'inmy_staff';
  const isBoomika = String(inmyStaff?.username || '').toLowerCase() === 'boomika';
  const [activeView, setActiveView] = useState('new'); // new | history
  const [staffList, setStaffList] = useState([]);
  const [invoiceNumber, setInvoiceNumber] = useState(generateInvoiceNo);
  const [aboutSolution, setAboutSolution] = useState(
    'InMySolution provides end-to-end business software applications, cloud POS, CRM, ERP, and custom web/mobile solutions tailored for retail, food, medical, and service businesses.'
  );

  const [client, setClient] = useState({
    businessName: '',
    ownerName: '',
    mobile: '',
    email: '',
    projectUrl: '',
    amount: '',
    advancePaid: '',
    paymentMode: 'UPI / Bank Transfer',
  });

  const totalAmount = Math.max(0, Number(client.amount || 0));
  const advanceAmount = Math.min(totalAmount, Math.max(0, Number(client.advancePaid || 0)));
  const balanceAmount = Math.max(0, totalAmount - advanceAmount);

  const [selectedModules, setSelectedModules] = useState(['CRM', 'ERP', 'Billing', 'ProductDisplay', 'Ordering']);
  const [dropdownModule, setDropdownModule] = useState('');
  const [draggedKey, setDraggedKey] = useState(null);
  const [responsibleStaffId, setResponsibleStaffId] = useState('');
  const [projectParagraph, setProjectParagraph] = useState(
    'This software application includes cloud POS billing, inventory & stock control, customer CRM/Khata tracking, product showcase, and real-time business reports. You can use it daily on desktop or mobile to manage sales, track staff, and share digital invoices with customers.'
  );
  const [termsText, setTermsText] = useState(DEFAULT_TERMS);
  const [privacyText, setPrivacyText] = useState(DEFAULT_PRIVACY);
  const [staffSignature, setStaffSignature] = useState('');
  const [clientSignature, setClientSignature] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [defaultAdminId, setDefaultAdminId] = useState('');
  const [defaultAdminPassword, setDefaultAdminPassword] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (isStaffMode) {
      if (inmyStaff) {
        const selfEntry = {
          _id: inmyStaff._id || 'boomika',
          name: inmyStaff.name || 'Boomika',
          mobile: inmyStaff.mobile || '',
          username: inmyStaff.username || 'boomika',
        };
        setStaffList([selfEntry]);
        setResponsibleStaffId(selfEntry._id);
      }
      return;
    }

    apiRequest('/inmy-manager/staff', { role: 'inmy_manager' })
      .then((res) => {
        const list = res.staff || [];
        setStaffList(list);
        if (list.length > 0 && !responsibleStaffId) {
          setResponsibleStaffId(list[0]._id);
        }
      })
      .catch(() => {});
  }, [isStaffMode, inmyStaff]);

  if (isStaffMode && !isBoomika) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm font-semibold text-rose-700">
        InMyProductBilling is restricted to authorized staff only.
      </div>
    );
  }

  const responsibleStaff = staffList.find((s) => s._id === responsibleStaffId) || null;
  const allSelected = selectedModules.length === AVAILABLE_MODULES.length;

  function toggleAll() {
    if (allSelected) {
      setSelectedModules([]);
    } else {
      setSelectedModules(AVAILABLE_MODULES.map((m) => m.key));
    }
  }

  function toggleModule(key) {
    setSelectedModules((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function addFromDropdown(key) {
    if (!key) return;
    setSelectedModules((prev) => (prev.includes(key) ? prev : [...prev, key]));
    setDropdownModule('');
  }

  function handleDropToBox(e) {
    e.preventDefault();
    if (draggedKey && !selectedModules.includes(draggedKey)) {
      setSelectedModules((prev) => [...prev, draggedKey]);
    }
    setDraggedKey(null);
  }

  function buildSoftwarePdfDoc() {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const dateStr = new Date().toLocaleDateString('en-IN', { dateStyle: 'medium' });

    // Header
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('InMySolution', 14, 18);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Invoice #: ${invoiceNumber}`, 196, 15, { align: 'right' });
    doc.text(`Date: ${dateStr}`, 196, 20, { align: 'right' });

    doc.setFontSize(9);
    doc.setTextColor(80);
    const aboutLines = doc.splitTextToSize(aboutSolution, 180);
    doc.text(aboutLines, 14, 26);

    let y = 26 + aboutLines.length * 4.5 + 4;
    doc.setDrawColor(210);
    doc.line(14, y, 196, y);
    y += 7;

    // Client & Staff Info
    doc.setTextColor(0);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Billed To:', 14, y);
    doc.text('Responsible INMY Support Staff:', 110, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(`Business: ${client.businessName || '-'}`, 14, y);
    doc.text(`Staff: ${responsibleStaff?.name || 'InMySolution Support'}`, 110, y);
    y += 5;
    doc.text(`Owner: ${client.ownerName || '-'} | Ph: ${client.mobile || '-'}`, 14, y);
    doc.text(`Phone: ${responsibleStaff?.mobile || '-'} (Call for any website issues)`, 110, y);
    y += 5;
    if (client.projectUrl || client.email) {
      doc.text(`Project/Email: ${client.projectUrl || client.email}`, 14, y);
      y += 6;
    } else {
      y += 3;
    }

    // Sold Modules Table
    const rows = selectedModules.map((key, idx) => {
      const m = AVAILABLE_MODULES.find((x) => x.key === key) || { label: key, desc: '' };
      return [idx + 1, m.label, m.desc, 'Included'];
    });

    autoTable(doc, {
      startY: y,
      head: [['#', 'Software Module', 'Description', 'Status']],
      body: rows.length > 0 ? rows : [['1', 'Custom Software Package', 'InMySolution Application', 'Included']],
      styles: { fontSize: 8.5, cellPadding: 2.5 },
      headStyles: { fillColor: [15, 23, 42] },
    });

    y = (doc.lastAutoTable?.finalY || y + 20) + 8;

    // Amount Box
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(
      `Total Software Package Amount: Rs. ${totalAmount.toFixed(2)} (${client.paymentMode})`,
      14,
      y
    );
    y += 6;
    if (advanceAmount > 0) {
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(`Advance Paid: Rs. ${advanceAmount.toFixed(2)}`, 14, y);
      doc.setFont('helvetica', 'bold');
      doc.text(`Balance Due: Rs. ${balanceAmount.toFixed(2)}`, 110, y);
      y += 6;
    }
    y += 2;

    // Project Usage Paragraph
    doc.setFontSize(10);
    doc.text('Project Details & Usage:', 14, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    const projLines = doc.splitTextToSize(projectParagraph, 182);
    doc.text(projLines, 14, y);
    y += projLines.length * 4 + 5;

    // Terms & Conditions & Privacy Policy (hidden when Advance is paid)
    if (advanceAmount <= 0) {
      if (y > 235) {
        doc.addPage();
        y = 18;
      }
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('Terms & Conditions:', 14, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      const tLines = doc.splitTextToSize(termsText, 182);
      doc.text(tLines, 14, y);
      y += tLines.length * 3.8 + 5;

      // Privacy Policy
      if (y > 250) {
        doc.addPage();
        y = 18;
      }
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('Privacy Policy:', 14, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      const pLines = doc.splitTextToSize(privacyText, 182);
      doc.text(pLines, 14, y);
      y += pLines.length * 3.8 + 6;
    }

    // Signatures & Acceptance
    if (y > 245) {
      doc.addPage();
      y = 20;
    }
    y += 6;
    doc.setDrawColor(160);
    doc.line(14, y + 12, 84, y + 12);
    doc.line(118, y + 12, 196, y + 12);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text(staffSignature || responsibleStaff?.name || 'INMY Staff', 14, y + 8);
    doc.text(clientSignature || client.ownerName || 'Client Receiver', 118, y + 8);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text('Authorized Staff Signature', 14, y + 17);
    doc.text('Client / Application Receiver Signature', 118, y + 17);
    if (termsAccepted) {
      doc.setFont('helvetica', 'bold');
      doc.text('[Accepted] Terms and Conditions & Privacy Policy Accepted', 14, y + 25);
    }

    return doc;
  }

  async function persistBillSilently() {
    if (!client.businessName.trim() || !client.ownerName.trim()) return;
    const endpoint = isStaffMode ? '/ops/staff/products' : '/ops/manager/products';
    try {
      await apiRequest(endpoint, {
        method: 'POST',
        role,
        body: {
          invoiceNumber,
          clientName: client.ownerName,
          businessName: client.businessName,
          mobile: client.mobile,
          email: client.email,
          projectUrl: client.projectUrl,
          defaultAdminId,
          defaultAdminPassword,
          modulesSold: selectedModules,
          totalAmount,
          advancePaid,
          paymentMode: client.paymentMode,
          responsibleStaffName: responsibleStaff?.name || '',
          responsibleStaffMobile: responsibleStaff?.mobile || '',
          confirmationSigned: Boolean(clientSignature.trim()),
          notes: projectParagraph,
          assignedStaffId: responsibleStaffId || undefined,
        },
      });
    } catch {
      // ignore background save failure
    }
  }

  async function handleBalanceReminderPdf() {
    await persistBillSilently();
    const doc = new jsPDF({ unit: 'mm', format: 'a5' });
    doc.setFontSize(15);
    doc.setFont('helvetica', 'bold');
    doc.text('InMySolution — Balance Payment Reminder', 12, 18);
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'normal');
    doc.text(`Invoice #: ${invoiceNumber}`, 12, 26);
    doc.text(`Date: ${new Date().toLocaleDateString('en-IN')}`, 12, 31);
    doc.line(12, 35, 136, 35);

    const rows = [
      ['Business Name:', client.businessName || '-'],
      ['Client Name:', client.ownerName || '-'],
      ['Mobile:', client.mobile || '-'],
      ['Total Amount:', `Rs. ${totalAmount.toFixed(2)}`],
      ['Advance Paid:', `Rs. ${advanceAmount.toFixed(2)}`],
      ['Balance Due:', `Rs. ${balanceAmount.toFixed(2)}`],
      ['Support Staff:', `${responsibleStaff?.name || 'INMY Staff'} (${responsibleStaff?.mobile || '-'})`],
    ];
    let y = 43;
    rows.forEach(([k, v]) => {
      doc.setFont('helvetica', 'bold');
      doc.text(k, 12, y);
      doc.setFont('helvetica', 'normal');
      doc.text(String(v), 52, y);
      y += 7;
    });

    y += 10;
    doc.line(12, y + 8, 64, y + 8);
    doc.line(82, y + 8, 136, y + 8);
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.text(staffSignature || responsibleStaff?.name || 'INMY Staff', 12, y + 5);
    doc.text(clientSignature || client.ownerName || 'Client', 82, y + 5);
    doc.setFont('helvetica', 'normal');
    doc.text('Staff Signature', 12, y + 13);
    doc.text('Client Signature', 82, y + 13);
    if (termsAccepted) {
      doc.setFont('helvetica', 'bold');
      doc.text('Terms and Conditions & Privacy Policy Accepted', 12, y + 21);
    }

    doc.save(`${invoiceNumber}-Balance-Reminder.pdf`);
    setStatusMsg(`Generated ${invoiceNumber}-Balance-Reminder.pdf!`);
  }

  async function handleSaveToProductMgmt() {
    if (!client.businessName || !client.ownerName) {
      setStatusMsg('Enter Business Name and Owner Name first.');
      return;
    }
    await persistBillSilently();
    setStatusMsg('Saved bill & project details to Billing History & Product Management!');
  }

  async function handleDownloadPdf() {
    await persistBillSilently();
    const doc = buildSoftwarePdfDoc();
    doc.save(`${invoiceNumber}.pdf`);
    setStatusMsg(`Generated & downloaded ${invoiceNumber}.pdf (saved to Billing History).`);
  }

  async function handleShareWhatsApp() {
    await persistBillSilently();
    const doc = buildSoftwarePdfDoc();
    const filename = `${invoiceNumber}.pdf`;
    const pdfBlob = doc.output('blob');
    const pdfFile = new File([pdfBlob], filename, { type: 'application/pdf' });

    const modNames = selectedModules
      .map((k) => AVAILABLE_MODULES.find((m) => m.key === k)?.label || k)
      .join(', ');

    const msg = [
      `*InMySolution — Software Invoice*`,
      `Invoice #: *${invoiceNumber}*`,
      `Client: ${client.businessName || '-'} (${client.ownerName || '-'})`,
      `Modules Included: ${modNames || 'Custom Package'}`,
      `Total Amount: *₹${totalAmount.toFixed(2)}*`,
      ...(advanceAmount > 0
        ? [
            `Advance Paid: ₹${advanceAmount.toFixed(2)}`,
            `*Balance Due: ₹${balanceAmount.toFixed(2)}*`,
            ``,
          ]
        : [
            ``,
            `*Service & Maintenance:*`,
            `• 1 Year FREE Full Service (Backend, Frontend & Hosting)`,
            `• After 1 Year: ₹3,500/yr base maintenance (variable as per server/backend/maintenance costs)`,
            `• New features billed separately • Source files not shared`,
            ``,
          ]),
      `*Responsible Support Staff:*`,
      `${responsibleStaff?.name || 'InMySolution Support'} (${responsibleStaff?.mobile || '-'})`,
      `(Call this staff for any website/software support)`,
    ].join('\n');

    if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
      try {
        await navigator.share({
          title: `InMySolution Invoice ${invoiceNumber}`,
          text: msg,
          files: [pdfFile],
        });
        setStatusMsg(`Shared ${filename} via WhatsApp!`);
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }

    doc.save(filename);
    const digits = String(client.mobile || '').replace(/\D/g, '');
    const phone = digits.length === 10 ? `91${digits}` : digits;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
    setStatusMsg(`Downloaded ${filename} & opened WhatsApp — attach the PDF in chat!`);
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">InMyProductBilling</h1>
          <p className="text-sm text-slate-500">
            Generate software application sales bills for InMySolution clients (PDF + WhatsApp)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setActiveView('new')}
              className={`rounded-lg px-3 py-1.5 ${
                activeView === 'new' ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              New Product Bill
            </button>
            <button
              type="button"
              onClick={() => setActiveView('history')}
              className={`rounded-lg px-3 py-1.5 ${
                activeView === 'history' ? 'bg-orange-600 text-white' : 'text-slate-600'
              }`}
            >
              Billing History
            </button>
          </div>
          {activeView === 'new' && (
            <>
              <button
                type="button"
                onClick={() => setInvoiceNumber(generateInvoiceNo())}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                New Invoice #
              </button>
              <span className="rounded-xl bg-slate-900 px-3 py-2 font-mono text-xs font-bold text-white">
                {invoiceNumber}
              </span>
            </>
          )}
        </div>
      </div>

      {activeView === 'history' ? (
        <ProductBillingHistoryPanel role={role} />
      ) : (
        <>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {statusMsg}
        </div>
      )}

      {/* About InMySolution */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900">About InMySolution</h2>
        <textarea
          rows={2}
          value={aboutSolution}
          onChange={(e) => setAboutSolution(e.target.value)}
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      {/* Client Details */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900">Client &amp; Billing Details</h2>
        <div className="grid gap-3 sm:grid-cols-3 text-sm">
          <input
            placeholder="Client Business / Shop Name *"
            value={client.businessName}
            onChange={(e) => setClient({ ...client, businessName: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2"
          />
          <input
            placeholder="Client Owner Name *"
            value={client.ownerName}
            onChange={(e) => setClient({ ...client, ownerName: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2"
          />
          <input
            placeholder="WhatsApp Mobile *"
            value={client.mobile}
            onChange={(e) => setClient({ ...client, mobile: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2"
          />
          <input
            placeholder="Client Email (Optional)"
            value={client.email}
            onChange={(e) => setClient({ ...client, email: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2"
          />
          <input
            placeholder="Website / Project URL (Optional)"
            value={client.projectUrl}
            onChange={(e) => setClient({ ...client, projectUrl: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2"
          />
          <input
            type="number"
            min="0"
            placeholder="Software Sale Amount (₹) *"
            value={client.amount}
            onChange={(e) => setClient({ ...client, amount: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 font-bold"
          />
          <input
            type="number"
            min="0"
            placeholder="Advance Paid (₹) (Optional)"
            value={client.advancePaid}
            onChange={(e) => setClient({ ...client, advancePaid: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 font-semibold"
          />
          <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs">
            <span>
              Total: <strong className="text-slate-900">₹{totalAmount.toFixed(2)}</strong>
            </span>
            <span>
              Advance Paid: <strong className="text-emerald-700">₹{advanceAmount.toFixed(2)}</strong>
            </span>
            <span>
              Balance Due: <strong className="text-orange-600">₹{balanceAmount.toFixed(2)}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Software Modules (Click, All, Drag & Drop + Dropdown) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Sold Software Modules</h2>
            <p className="text-xs text-slate-500">
              Click, select All, drag &amp; drop into the box below, or add from the dropdown
            </p>
          </div>
          <button
            type="button"
            onClick={toggleAll}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold ${
              allSelected ? 'bg-violet-600 text-white' : 'border border-slate-300 bg-slate-50 text-slate-800'
            }`}
          >
            <CheckSquare className="h-3.5 w-3.5" />
            {allSelected ? 'All Selected' : 'Select All'}
          </button>
        </div>

        {/* Draggable Chips */}
        <div className="flex flex-wrap gap-2">
          {AVAILABLE_MODULES.map((m) => {
            const active = selectedModules.includes(m.key);
            return (
              <button
                key={m.key}
                type="button"
                draggable
                onDragStart={() => setDraggedKey(m.key)}
                onClick={() => toggleModule(m.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  active
                    ? 'border-orange-500 bg-orange-50 text-orange-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <GripVertical className="h-3.5 w-3.5 opacity-50" />
                {m.label}
              </button>
            );
          })}
        </div>

        {/* Drop Box + Dropdown Beside It */}
        <div className="grid gap-3 md:grid-cols-3 items-start">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDropToBox}
            className="md:col-span-2 min-h-[110px] rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-3 space-y-2"
          >
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Selected Deliverables ({selectedModules.length}) — Drop modules here
            </div>
            {selectedModules.length === 0 ? (
              <p className="text-xs text-slate-400">No modules selected yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {selectedModules.map((key) => {
                  const m = AVAILABLE_MODULES.find((x) => x.key === key);
                  return (
                    <span
                      key={key}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white"
                    >
                      {m?.label || key}
                      <button type="button" onClick={() => toggleModule(key)} className="text-slate-300 hover:text-white">
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2">
            <label className="block text-xs font-bold text-slate-700">Quick Add from Dropdown</label>
            <select
              value={dropdownModule}
              onChange={(e) => {
                setDropdownModule(e.target.value);
                addFromDropdown(e.target.value);
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
            >
              <option value="">-- Select Module --</option>
              {AVAILABLE_MODULES.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={toggleAll}
              className="inline-flex w-full items-center justify-center gap-1 rounded-xl bg-slate-100 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
            >
              <Plus className="h-3.5 w-3.5" /> Add All Modules
            </button>
          </div>
        </div>
      </div>

      {/* Responsible INMY Staff */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900">Responsible INMY Staff (Client Support Contact)</h2>
        <div className="grid gap-3 sm:grid-cols-2 items-center">
          <select
            value={responsibleStaffId}
            disabled={isStaffMode}
            onChange={(e) => setResponsibleStaffId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold disabled:bg-slate-100"
          >
            {!isStaffMode && <option value="">-- Select Responsible Staff --</option>}
            {staffList.map((st) => (
              <option key={st._id} value={st._id}>
                {st.name} ({st.mobile}) — @{st.username}
              </option>
            ))}
          </select>
          {responsibleStaff && (
            <div className="flex items-center justify-between rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2.5 text-xs">
              <div>
                <div className="font-bold text-slate-900">{responsibleStaff.name}</div>
                <div className="text-slate-600">
                  Client calls this staff for any website issues; staff coordinates with InMySolution.
                </div>
              </div>
              <a
                href={`tel:${responsibleStaff.mobile}`}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 font-bold text-white"
              >
                <PhoneCall className="h-3.5 w-3.5" /> Call
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Project Details Paragraph */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
        <h2 className="text-sm font-bold text-slate-900">Project Details &amp; How You Can Use It</h2>
        <textarea
          rows={3}
          value={projectParagraph}
          onChange={(e) => setProjectParagraph(e.target.value)}
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      {/* Terms & Conditions + Privacy Policy (hidden when Advance is entered) */}
      {advanceAmount <= 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
            <h2 className="text-sm font-bold text-slate-900">
              Terms &amp; Conditions (1 Yr Free + ₹3,500/yr Variable Maintenance)
            </h2>
            <textarea
              rows={7}
              value={termsText}
              onChange={(e) => setTermsText(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs leading-relaxed"
            />
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
            <h2 className="text-sm font-bold text-slate-900">Privacy Policy</h2>
            <textarea
              rows={7}
              value={privacyText}
              onChange={(e) => setPrivacyText(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs leading-relaxed"
            />
          </div>
        </div>
      )}

      {/* Signatures, Project Admin Credentials & Actions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-bold text-slate-900">
          Project Credentials (Optional) &amp; Signatures
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 text-sm">
          <input
            placeholder="Project Default Admin ID (for Admin tracking)"
            value={defaultAdminId}
            onChange={(e) => setDefaultAdminId(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2"
          />
          <input
            placeholder="Project Default Admin Password"
            value={defaultAdminPassword}
            onChange={(e) => setDefaultAdminPassword(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2"
          />
          <input
            placeholder={`Staff Signature Name (${responsibleStaff?.name || 'INMY Staff'})`}
            value={staffSignature}
            onChange={(e) => setStaffSignature(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2"
          />
          <input
            placeholder={`Client / Receiver Signature Name (${client.ownerName || 'Client'})`}
            value={clientSignature}
            onChange={(e) => setClientSignature(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2"
          />
        </div>
        <label className="flex items-center gap-2 text-xs font-bold text-slate-800">
          <input
            type="checkbox"
            checked={termsAccepted}
            onChange={(e) => setTermsAccepted(e.target.checked)}
          />
          <span>Terms and Conditions &amp; Privacy Policy Accepted</span>
        </label>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-3 pb-8">
        <button
          type="button"
          onClick={handleDownloadPdf}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800"
        >
          <Download className="h-4 w-4" />
          Generate &amp; Download PDF
        </button>
        {advanceAmount > 0 && (
          <button
            type="button"
            onClick={handleBalanceReminderPdf}
            className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-3 text-sm font-bold text-white hover:bg-orange-700"
          >
            <FileText className="h-4 w-4" />
            Balance Reminder PDF
          </button>
        )}
        <button
          type="button"
          onClick={handleShareWhatsApp}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-700"
        >
          <MessageCircle className="h-4 w-4" />
          Generate PDF &amp; Share on WhatsApp
        </button>
        <button
          type="button"
          onClick={handleSaveToProductMgmt}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-800 hover:bg-slate-50"
        >
          Save to Product Management
        </button>
      </div>
        </>
      )}
    </div>
  );
}
