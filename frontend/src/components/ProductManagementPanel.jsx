import { useEffect, useState } from 'react';
import { Cloud, Globe, Lock, Pencil, Plus, Server, Trash2, X } from 'lucide-react';
import { apiRequest } from '../lib/api';

const emptyInfra = {
  cloudProvider: '',
  cloudAccountName: '',
  cloudEmail: '',
  frontendHosting: '',
  frontendEmail: '',
  backendHosting: '',
  backendEmail: '',
  domainName: '',
  domainRegistrar: '',
  domainEmail: '',
  databaseInfo: '',
  summaryParagraph: '',
};

export default function ProductManagementPanel({ role = 'admin' }) {
  const isAdmin = role === 'admin';
  const baseEndpoint = isAdmin
    ? '/ops/admin/products'
    : role === 'inmy_manager'
      ? '/ops/manager/products'
      : '/ops/staff/products';

  const [records, setRecords] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    invoiceNumber: '',
    clientName: '',
    businessName: '',
    mobile: '',
    email: '',
    projectUrl: '',
    defaultAdminId: '',
    defaultAdminPassword: '',
    modulesSoldText: 'CRM, ERP, Billing, ProductDisplay, Ordering',
    totalAmount: '',
    advancePaid: '',
    notes: '',
    adminInfra: emptyInfra,
  });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  async function load() {
    try {
      const res = await apiRequest(baseEndpoint, { role });
      setRecords(res.records || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function openCreate() {
    setEditing(null);
    setForm({
      invoiceNumber: `INMY-SW-${Date.now().toString().slice(-6)}`,
      clientName: '',
      businessName: '',
      mobile: '',
      email: '',
      projectUrl: '',
      modulesSoldText: 'CRM, ERP, Billing, ProductDisplay, Ordering',
      totalAmount: '',
      advancePaid: '',
      notes: '',
      adminInfra: emptyInfra,
    });
    setModalOpen(true);
  }

  function openEdit(rec) {
    setEditing(rec);
    setForm({
      invoiceNumber: rec.invoiceNumber || '',
      clientName: rec.clientName || '',
      businessName: rec.businessName || '',
      mobile: rec.mobile || '',
      email: rec.email || '',
      projectUrl: rec.projectUrl || '',
      defaultAdminId: rec.defaultAdminId || '',
      defaultAdminPassword: rec.defaultAdminPassword || '',
      modulesSoldText: (rec.modulesSold || []).join(', '),
      totalAmount: String(rec.totalAmount || ''),
      advancePaid: String(rec.advancePaid || ''),
      notes: rec.notes || '',
      adminInfra: { ...emptyInfra, ...(rec.adminInfra || {}) },
    });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setMsg('');
    const payload = {
      invoiceNumber: form.invoiceNumber,
      clientName: form.clientName,
      businessName: form.businessName,
      mobile: form.mobile,
      email: form.email,
      projectUrl: form.projectUrl,
      defaultAdminId: form.defaultAdminId,
      defaultAdminPassword: form.defaultAdminPassword,
      modulesSold: form.modulesSoldText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      totalAmount: Number(form.totalAmount || 0),
      advancePaid: Number(form.advancePaid || 0),
      notes: form.notes,
      ...(isAdmin ? { adminInfra: form.adminInfra } : {}),
    };

    try {
      if (editing && isAdmin) {
        await apiRequest(`/ops/admin/products/${editing._id}`, {
          method: 'PUT',
          role: 'admin',
          body: payload,
        });
        setMsg('Product & Infrastructure details updated!');
      } else {
        await apiRequest(baseEndpoint, { method: 'POST', role, body: payload });
        setMsg('Local Product Bill / Project saved!');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Product Management</h1>
          <p className="text-sm text-slate-500">
            {isAdmin
              ? 'Manage local InMyProduct client sales + private Cloud, Frontend, Backend, Domain & Credential details'
              : 'Record local InMyProduct customer bills & delivery details'}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-700"
        >
          <Plus className="h-4 w-4" /> Add Product Bill / Project
        </button>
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

      <div className="space-y-4">
        {records.map((rec) => (
          <div key={rec._id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                    {rec.invoiceNumber}
                  </span>
                  <h3 className="text-base font-extrabold text-slate-900">{rec.businessName}</h3>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Client: {rec.clientName} {rec.mobile ? `• ${rec.mobile}` : ''}
                  {rec.projectUrl && (
                    <>
                      {' • '}
                      <a
                        href={rec.projectUrl.startsWith('http') ? rec.projectUrl : `https://${rec.projectUrl}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-bold text-orange-600 underline"
                      >
                        {rec.projectUrl}
                      </a>
                    </>
                  )}
                </p>
                {(rec.defaultAdminId || rec.defaultAdminPassword) && (
                  <p className="mt-1 text-xs font-mono text-slate-700">
                    Default Admin ID: <strong>{rec.defaultAdminId || '-'}</strong> • Pass:{' '}
                    <strong>{rec.defaultAdminPassword || '-'}</strong>
                  </p>
                )}
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {(rec.modulesSold || []).map((m) => (
                    <span key={m} className="rounded-full bg-orange-50 px-2.5 py-0.5 text-[11px] font-bold text-orange-700">
                      {m}
                    </span>
                  ))}
                </div>
              </div>

              <div className="text-right">
                <div className="text-sm font-extrabold text-slate-900">
                  Total: ₹{Number(rec.totalAmount || 0).toFixed(2)}
                </div>
                {Number(rec.advancePaid) > 0 && (
                  <div className="text-xs font-semibold text-emerald-700">
                    Advance: ₹{Number(rec.advancePaid).toFixed(2)} • Bal: ₹{Number(rec.balanceDue || 0).toFixed(2)}
                  </div>
                )}
                {isAdmin && (
                  <div className="mt-2 flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(rec)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white"
                    >
                      <Pencil className="h-3 w-3" /> Edit / Infra
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(`Delete ${rec.businessName}?`)) return;
                        await apiRequest(`/ops/admin/products/${rec._id}`, { method: 'DELETE', role: 'admin' });
                        await load();
                      }}
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {isAdmin && rec.adminInfra && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-2 text-xs">
                <div className="flex items-center gap-1.5 font-extrabold text-indigo-900">
                  <Lock className="h-3.5 w-3.5" /> Admin-Only Cloud, Hosting &amp; Credentials
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <div><Cloud className="inline h-3 w-3 mr-1" /><strong>Cloud:</strong> {rec.adminInfra.cloudProvider || '-'} ({rec.adminInfra.cloudEmail || '-'})</div>
                  <div><Globe className="inline h-3 w-3 mr-1" /><strong>Frontend:</strong> {rec.adminInfra.frontendHosting || '-'} ({rec.adminInfra.frontendEmail || '-'})</div>
                  <div><Server className="inline h-3 w-3 mr-1" /><strong>Backend:</strong> {rec.adminInfra.backendHosting || '-'} ({rec.adminInfra.backendEmail || '-'})</div>
                  <div><strong>Domain:</strong> {rec.adminInfra.domainName || '-'} ({rec.adminInfra.domainRegistrar || '-'} • {rec.adminInfra.domainEmail || '-'})</div>
                  <div><strong>Account Name:</strong> {rec.adminInfra.cloudAccountName || '-'}</div>
                  <div><strong>Database:</strong> {rec.adminInfra.databaseInfo || '-'}</div>
                </div>
                {rec.adminInfra.summaryParagraph && (
                  <p className="rounded-lg bg-white p-2.5 text-slate-700 border border-indigo-100 whitespace-pre-wrap">
                    {rec.adminInfra.summaryParagraph}
                  </p>
                )}
              </div>
            )}
          </div>
        ))}

        {records.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No product bills or projects recorded yet.
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 overflow-y-auto">
          <div className="my-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editing ? 'Edit Project & Cloud Credentials' : 'Add Product Bill / Project'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-sm">
              <div className="grid gap-3 sm:grid-cols-2">
                <input required placeholder="Invoice Number *" value={form.invoiceNumber} onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 font-mono" />
                <input required placeholder="Business / Project Name *" value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input required placeholder="Client Owner Name *" value={form.clientName} onChange={(e) => setForm({ ...form, clientName: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input placeholder="Mobile" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input placeholder="Total Amount (₹)" type="number" min="0" value={form.totalAmount} onChange={(e) => setForm({ ...form, totalAmount: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input placeholder="Advance Paid (₹)" type="number" min="0" value={form.advancePaid} onChange={(e) => setForm({ ...form, advancePaid: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <input placeholder="Modules Sold (comma separated)" value={form.modulesSoldText} onChange={(e) => setForm({ ...form, modulesSoldText: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <input placeholder="Project / Website URL" value={form.projectUrl} onChange={(e) => setForm({ ...form, projectUrl: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              <div className="grid gap-3 sm:grid-cols-2">
                <input placeholder="Default Admin ID" value={form.defaultAdminId} onChange={(e) => setForm({ ...form, defaultAdminId: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
                <input placeholder="Default Admin Password" value={form.defaultAdminPassword} onChange={(e) => setForm({ ...form, defaultAdminPassword: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2" />
              </div>

              {isAdmin && (
                <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wide text-indigo-900">
                    Admin Only: Cloud, Hosting, Domain &amp; Credentials
                  </h3>
                  <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
                    <input placeholder="Cloud Provider (AWS / Render / etc.)" value={form.adminInfra.cloudProvider} onChange={(e) => setForm({ ...form, adminInfra: { ...form.adminInfra, cloudProvider: e.target.value } })} className="rounded-xl border border-slate-300 bg-white px-3 py-2" />
                    <input placeholder="Cloud Account Name" value={form.adminInfra.cloudAccountName} onChange={(e) => setForm({ ...form, adminInfra: { ...form.adminInfra, cloudAccountName: e.target.value } })} className="rounded-xl border border-slate-300 bg-white px-3 py-2" />
                    <input placeholder="Cloud Account Email ID" value={form.adminInfra.cloudEmail} onChange={(e) => setForm({ ...form, adminInfra: { ...form.adminInfra, cloudEmail: e.target.value } })} className="rounded-xl border border-slate-300 bg-white px-3 py-2" />
                    <input placeholder="Database Provider / Email" value={form.adminInfra.databaseInfo} onChange={(e) => setForm({ ...form, adminInfra: { ...form.adminInfra, databaseInfo: e.target.value } })} className="rounded-xl border border-slate-300 bg-white px-3 py-2" />
                    <input placeholder="Frontend Running On (Vercel / Netlify)" value={form.adminInfra.frontendHosting} onChange={(e) => setForm({ ...form, adminInfra: { ...form.adminInfra, frontendHosting: e.target.value } })} className="rounded-xl border border-slate-300 bg-white px-3 py-2" />
                    <input placeholder="Frontend Account Email ID" value={form.adminInfra.frontendEmail} onChange={(e) => setForm({ ...form, adminInfra: { ...form.adminInfra, frontendEmail: e.target.value } })} className="rounded-xl border border-slate-300 bg-white px-3 py-2" />
                    <input placeholder="Backend Running On (Render / VPS)" value={form.adminInfra.backendHosting} onChange={(e) => setForm({ ...form, adminInfra: { ...form.adminInfra, backendHosting: e.target.value } })} className="rounded-xl border border-slate-300 bg-white px-3 py-2" />
                    <input placeholder="Backend Account Email ID" value={form.adminInfra.backendEmail} onChange={(e) => setForm({ ...form, adminInfra: { ...form.adminInfra, backendEmail: e.target.value } })} className="rounded-xl border border-slate-300 bg-white px-3 py-2" />
                    <input placeholder="Domain Name (e.g. myshop.com)" value={form.adminInfra.domainName} onChange={(e) => setForm({ ...form, adminInfra: { ...form.adminInfra, domainName: e.target.value } })} className="rounded-xl border border-slate-300 bg-white px-3 py-2" />
                    <input placeholder="Domain Purchased From + Email ID" value={`${form.adminInfra.domainRegistrar}${form.adminInfra.domainEmail ? ` (${form.adminInfra.domainEmail})` : ''}`} onChange={(e) => setForm({ ...form, adminInfra: { ...form.adminInfra, domainRegistrar: e.target.value, domainEmail: '' } })} className="rounded-xl border border-slate-300 bg-white px-3 py-2" />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-indigo-900">
                      Deployment &amp; Credentials Summary (Paragraph)
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Write complete hosting, domain, email IDs, and credential notes in paragraph form..."
                      value={form.adminInfra.summaryParagraph}
                      onChange={(e) => setForm({ ...form, adminInfra: { ...form.adminInfra, summaryParagraph: e.target.value } })}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 font-semibold">Cancel</button>
                <button type="submit" className="rounded-xl bg-orange-600 px-5 py-2 font-bold text-white hover:bg-orange-700">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
