import { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  CheckCircle2,
  ClipboardList,
  FileSpreadsheet,
  PhoneCall,
  Plus,
  Send,
  Upload,
} from 'lucide-react';
import { apiRequest } from '../lib/api';

const STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Pending', cls: 'bg-slate-100 text-slate-700' },
  { value: 'CALLED', label: 'Called', cls: 'bg-sky-100 text-sky-700' },
  { value: 'INTERESTED', label: 'Interested', cls: 'bg-amber-100 text-amber-800' },
  { value: 'FOLLOW_UP', label: 'Follow-Up', cls: 'bg-violet-100 text-violet-700' },
  { value: 'DEMO_BOOKED', label: 'Demo Booked', cls: 'bg-indigo-100 text-indigo-700' },
  { value: 'CONVERTED', label: 'Converted', cls: 'bg-emerald-100 text-emerald-700' },
  { value: 'NOT_INTERESTED', label: 'Not Interested', cls: 'bg-rose-100 text-rose-700' },
];

function parseBulkRawText(rawText) {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const leads = [];
  for (const line of lines) {
    // Extract 10+ digit phone number anywhere in the line
    const phoneMatch = line.match(/(\+?\d[\d\s-]{8,14}\d)/);
    const mobile = phoneMatch ? phoneMatch[1].replace(/[^\d+]/g, '') : '';
    const cleaned = phoneMatch ? line.replace(phoneMatch[0], ' ').trim() : line;
    const parts = cleaned
      .split(/[,\t|;/-]+/)
      .map((p) => p.trim())
      .filter(Boolean);

    const customerName = parts[0] || (mobile ? `Customer ${mobile.slice(-4)}` : '');
    const businessName = parts[1] || '';
    const city = parts[2] || '';
    const category = parts[3] || '';
    if (customerName && mobile) {
      leads.push({ customerName, businessName, mobile, city, category });
    }
  }
  return leads;
}

export default function FollowUpsPanel({ role = 'admin' }) {
  const isAdmin = role === 'admin';
  const isManager = role === 'inmy_manager';
  const isStaff = role === 'inmy_staff';
  const baseEndpoint = isAdmin
    ? '/ops/admin/followups'
    : isManager
      ? '/ops/manager/followups'
      : '/ops/staff/followups';

  const [followups, setFollowups] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [managers, setManagers] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [staffFilter, setStaffFilter] = useState('');

  // Assign / Add form (Admin & Manager, or quick log for Staff)
  const [assignRole, setAssignRole] = useState('inmy_staff');
  const [assignedStaffId, setAssignedStaffId] = useState('');
  const [assignedManagerId, setAssignedManagerId] = useState('');
  const [singleLead, setSingleLead] = useState({
    customerName: '',
    businessName: '',
    mobile: '',
    city: '',
    category: '',
  });

  // Bulk Import (Excel / CSV / Text)
  const [bulkTab, setBulkTab] = useState('single'); // single | file | text
  const [rawText, setRawText] = useState('');
  const [parsedPreview, setParsedPreview] = useState([]);
  const [draftFeedback, setDraftFeedback] = useState({});
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  async function load() {
    setError('');
    try {
      const qs = new URLSearchParams();
      if (isAdmin && statusFilter !== 'ALL') qs.set('status', statusFilter);
      if ((isAdmin || isManager) && staffFilter) qs.set('staffId', staffFilter);
      const qStr = qs.toString() ? `?${qs.toString()}` : '';
      const res = await apiRequest(`${baseEndpoint}${qStr}`, { role });
      setFollowups(res.followups || []);
      if (res.staffList) {
        setStaffList(res.staffList);
        if (!assignedStaffId && res.staffList.length > 0) setAssignedStaffId(res.staffList[0]._id);
      }
      if (res.managers) {
        setManagers(res.managers);
        if (!assignedManagerId && res.managers.length > 0) setAssignedManagerId(res.managers[0]._id);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, [statusFilter, staffFilter]);

  async function handleAddSingle(e) {
    e.preventDefault();
    setMsg('');
    setError('');
    try {
      await apiRequest(baseEndpoint, {
        method: 'POST',
        role,
        body: {
          ...singleLead,
          assignedRole: isStaff ? 'inmy_staff' : assignRole,
          assignedStaffId,
          assignedManagerId,
        },
      });
      setSingleLead({ customerName: '', businessName: '', mobile: '', city: '', category: '' });
      setMsg('Follow-up lead added & assigned!');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target.result, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
        const mapped = rows
          .map((r) => {
            const keys = Object.keys(r);
            const findVal = (patterns) => {
              const k = keys.find((key) => patterns.some((p) => key.toLowerCase().includes(p)));
              return k ? String(r[k]).trim() : '';
            };
            const customerName =
              findVal(['customer', 'name', 'owner', 'client']) || String(r[keys[0]] || '').trim();
            const mobile =
              findVal(['mobile', 'phone', 'contact', 'whatsapp', 'number']) ||
              String(r[keys[1]] || '').trim();
            const businessName = findVal(['business', 'shop', 'store', 'company']);
            const city = findVal(['city', 'area', 'place', 'location', 'address']);
            const category = findVal(['category', 'type']);
            return { customerName, businessName, mobile, city, category };
          })
          .filter((x) => x.customerName && x.mobile);
        setParsedPreview(mapped);
        setMsg(`Parsed ${mapped.length} leads from ${file.name}. Review & click Assign All.`);
      } catch {
        setError('Could not read Excel/CSV file. Ensure it has Name and Mobile columns.');
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  }

  function handleParseText() {
    const parsed = parseBulkRawText(rawText);
    setParsedPreview(parsed);
    if (parsed.length === 0) {
      setError('No valid leads found. Include Name and 10-digit Mobile on each line.');
    } else {
      setError('');
      setMsg(`Extracted ${parsed.length} leads from pasted text. Review & click Assign All.`);
    }
  }

  async function handleAssignBulk() {
    if (parsedPreview.length === 0) return;
    setError('');
    setMsg('');
    try {
      const res = await apiRequest(baseEndpoint, {
        method: 'POST',
        role,
        body: {
          leads: parsedPreview,
          assignedRole: assignRole,
          assignedStaffId,
          assignedManagerId,
        },
      });
      setParsedPreview([]);
      setRawText('');
      setMsg(`Successfully assigned ${res.count} follow-up leads!`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdateLead(lead, nextStatus) {
    const fb = draftFeedback[lead._id] !== undefined ? draftFeedback[lead._id] : lead.feedback;
    const patchUrl = isManager ? `/ops/manager/followups/${lead._id}` : `/ops/staff/followups/${lead._id}`;
    try {
      await apiRequest(patchUrl, {
        method: 'PATCH',
        role,
        body: { status: nextStatus || lead.status, feedback: fb },
      });
      setMsg(`Updated ${lead.customerName}`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const visibleList = followups.filter((f) => statusFilter === 'ALL' || f.status === statusFilter);
  const pendingCount = followups.filter((f) => f.status === 'PENDING').length;
  const convertedCount = followups.filter((f) => f.status === 'CONVERTED').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Daily Follow-Ups &amp; Call Tracker</h1>
          <p className="text-sm text-slate-500">
            {isStaff
              ? 'Call assigned customers, update status, and record daily feedback'
              : 'Assign customer follow-ups via form, Excel/CSV, or bulk text and track live staff feedback'}
          </p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">Total Follow-Ups</div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">{followups.length}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">Pending Calls</div>
          <div className="mt-1 text-2xl font-extrabold text-orange-600">{pendingCount}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">Called / Active</div>
          <div className="mt-1 text-2xl font-extrabold text-indigo-600">
            {followups.length - pendingCount}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">Converted</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-600">{convertedCount}</div>
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {msg}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          {error}
        </div>
      )}

      {/* Assign / Import Box */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">
            {isStaff ? 'Add Walk-in / Self Follow-Up' : 'Assign Follow-Up Leads'}
          </h2>
          {!isStaff && (
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'single', label: 'Single Entry', icon: Plus },
                { key: 'file', label: 'Excel / CSV Upload', icon: FileSpreadsheet },
                { key: 'text', label: 'Bulk Text Paste', icon: ClipboardList },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setBulkTab(t.key)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${
                      bulkTab === t.key
                        ? 'bg-slate-900 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" /> {t.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Target Assignee (Admin & Manager) */}
        {!isStaff && (
          <div className="grid gap-3 sm:grid-cols-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
            <div>
              <label className="mb-1 block font-bold text-slate-700">Assign To Role</label>
              <select
                value={assignRole}
                onChange={(e) => setAssignRole(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-semibold"
              >
                <option value="inmy_staff">INMY Staff</option>
                <option value="inmy_manager">INMY Manager</option>
              </select>
            </div>
            {assignRole === 'inmy_staff' ? (
              <div className="sm:col-span-2">
                <label className="mb-1 block font-bold text-slate-700">Select Staff</label>
                <select
                  value={assignedStaffId}
                  onChange={(e) => setAssignedStaffId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-semibold"
                >
                  {staffList.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name} ({s.mobile}) — @{s.username}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              isAdmin && (
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-bold text-slate-700">Select Manager</label>
                  <select
                    value={assignedManagerId}
                    onChange={(e) => setAssignedManagerId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-semibold"
                  >
                    {managers.map((m) => (
                      <option key={m._id} value={m._id}>
                        {m.name} ({m.mobile}) — @{m.username}
                      </option>
                    ))}
                  </select>
                </div>
              )
            )}
          </div>
        )}

        {bulkTab === 'single' && (
          <form onSubmit={handleAddSingle} className="grid gap-2.5 sm:grid-cols-6 text-sm">
            <input
              required
              placeholder="Customer Name *"
              value={singleLead.customerName}
              onChange={(e) => setSingleLead({ ...singleLead, customerName: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2"
            />
            <input
              required
              placeholder="Mobile *"
              value={singleLead.mobile}
              onChange={(e) => setSingleLead({ ...singleLead, mobile: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2"
            />
            <input
              placeholder="Business / Shop"
              value={singleLead.businessName}
              onChange={(e) => setSingleLead({ ...singleLead, businessName: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2"
            />
            <input
              placeholder="City / Area"
              value={singleLead.city}
              onChange={(e) => setSingleLead({ ...singleLead, city: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2"
            />
            <input
              placeholder="Category"
              value={singleLead.category}
              onChange={(e) => setSingleLead({ ...singleLead, category: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2"
            />
            <button
              type="submit"
              className="rounded-xl bg-orange-600 px-4 py-2 font-bold text-white hover:bg-orange-700"
            >
              Add Lead
            </button>
          </form>
        )}

        {bulkTab === 'file' && !isStaff && (
          <div className="space-y-3">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center hover:border-orange-400">
              <Upload className="h-7 w-7 text-slate-400" />
              <span className="mt-2 text-sm font-bold text-slate-800">
                Upload Excel (.xlsx, .xls) or CSV (.csv)
              </span>
              <span className="mt-0.5 text-xs text-slate-500">
                Columns auto-detected: Name, Mobile, Business, City, Category
              </span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>
        )}

        {bulkTab === 'text' && !isStaff && (
          <div className="space-y-2.5">
            <textarea
              rows={4}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={`Paste bulk customer text (one per line), e.g.:\nRavi Kumar, 9876543210, Sri Hotel, Chennai, Restaurant\nMeena - 9840011223 - Fresh Mart - Salem - Grocery`}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono"
            />
            <button
              type="button"
              onClick={handleParseText}
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              Convert Text to Leads
            </button>
          </div>
        )}

        {parsedPreview.length > 0 && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-900">
                Ready to Assign: {parsedPreview.length} leads
              </span>
              <button
                type="button"
                onClick={handleAssignBulk}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Send className="h-3.5 w-3.5" /> Assign All ({parsedPreview.length})
              </button>
            </div>
            <div className="max-h-40 overflow-y-auto text-xs space-y-1">
              {parsedPreview.slice(0, 15).map((p, i) => (
                <div key={i} className="flex justify-between rounded bg-white px-2.5 py-1 border border-slate-200">
                  <span className="font-semibold">{p.customerName} {p.businessName ? `(${p.businessName})` : ''}</span>
                  <span className="font-mono text-slate-600">{p.mobile} • {p.city || '-'}</span>
                </div>
              ))}
              {parsedPreview.length > 15 && (
                <div className="text-center text-slate-500">+{parsedPreview.length - 15} more...</div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
        >
          <option value="ALL">All Statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>

        {!isStaff && staffList.length > 0 && (
          <select
            value={staffFilter}
            onChange={(e) => setStaffFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
          >
            <option value="">All Staff</option>
            {staffList.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Follow-ups List */}
      <div className="space-y-3">
        {visibleList.map((lead) => {
          const stMeta = STATUS_OPTIONS.find((s) => s.value === lead.status) || STATUS_OPTIONS[0];
          const fbVal = draftFeedback[lead._id] !== undefined ? draftFeedback[lead._id] : lead.feedback;
          return (
            <div key={lead._id} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-slate-900">{lead.customerName}</span>
                    {lead.businessName && (
                      <span className="text-xs font-semibold text-slate-600">• {lead.businessName}</span>
                    )}
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${stMeta.cls}`}>
                      {stMeta.label}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    📞 {lead.mobile} {lead.city ? `• ${lead.city}` : ''} {lead.category ? `• ${lead.category}` : ''}
                    {lead.assignedStaffId?.name && ` • Assigned: ${lead.assignedStaffId.name}`}
                    {lead.assignedManagerId?.name && ` • Assigned Mgr: ${lead.assignedManagerId.name}`}
                  </div>
                </div>

                <a
                  href={`tel:${lead.mobile}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  <PhoneCall className="h-3.5 w-3.5" /> Call Customer
                </a>
              </div>

              {(isStaff || isManager) ? (
                <div className="grid gap-2 sm:grid-cols-4 items-center">
                  <select
                    value={lead.status}
                    onChange={(e) => handleUpdateLead(lead, e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                  <input
                    value={fbVal}
                    onChange={(e) => setDraftFeedback({ ...draftFeedback, [lead._id]: e.target.value })}
                    placeholder="Enter call feedback / customer response..."
                    className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleUpdateLead(lead, lead.status)}
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Save Feedback
                  </button>
                </div>
              ) : (
                <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  <strong>Latest Feedback:</strong> {lead.feedback || 'No feedback entered yet'}
                </div>
              )}
            </div>
          );
        })}

        {visibleList.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No follow-up leads found.
          </div>
        )}
      </div>
    </div>
  );
}
