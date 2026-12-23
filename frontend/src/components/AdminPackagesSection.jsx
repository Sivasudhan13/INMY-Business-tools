import { useEffect, useState } from 'react';
import { Package, Plus, Trash2 } from 'lucide-react';
import { apiRequest } from '../lib/api';

export default function AdminPackagesSection() {
  const [packages, setPackages] = useState([]);
  const [percentageOptions, setPercentageOptions] = useState([0.5, 0.8, 1]);
  const [newPct, setNewPct] = useState('');
  const [stats, setStats] = useState({ totalPlatformFees: 0, totalBilledCount: 0, activePaidPartners: 0, trialPartners: 0 });
  const [form, setForm] = useState({
    name: '',
    billingCycle: 'monthly',
    price: '',
    perBillFee: '1',
    description: '',
  });
  const [msg, setMsg] = useState('');

  async function load() {
    try {
      const res = await apiRequest('/subscriptions/admin/packages', { role: 'admin' });
      setPackages(res.packages || []);
      if (Array.isArray(res.percentageOptions) && res.percentageOptions.length > 0) {
        setPercentageOptions(res.percentageOptions);
      }
      if (res.stats) setStats(res.stats);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setMsg('');
    await apiRequest('/subscriptions/admin/packages', {
      method: 'POST',
      role: 'admin',
      body: {
        ...form,
        price: Number(form.price || 0),
        perBillFee: Number(form.perBillFee ?? 1),
      },
    });
    setForm({ name: '', billingCycle: 'monthly', price: '', perBillFee: '1', description: '' });
    setMsg('New subscription package created.');
    await load();
  }

  async function updatePkg(pkg, patch) {
    await apiRequest(`/subscriptions/admin/packages/${pkg._id}`, {
      method: 'PUT',
      role: 'admin',
      body: patch,
    });
    setMsg(`Updated ${pkg.name}`);
    await load();
  }

  async function deletePkg(pkg) {
    if (!window.confirm(`Delete package "${pkg.name}"?`)) return;
    await apiRequest(`/subscriptions/admin/packages/${pkg._id}`, { method: 'DELETE', role: 'admin' });
    await load();
  }

  async function savePercentageOptions(nextList) {
    const res = await apiRequest('/subscriptions/admin/percentage-options', {
      method: 'PUT',
      role: 'admin',
      body: { percentageOptions: nextList },
    });
    setPercentageOptions(res.percentageOptions || nextList);
    setMsg('Partner percentage options updated.');
  }

  async function handleAddPct(e) {
    e.preventDefault();
    const val = Number(newPct);
    if (!Number.isFinite(val) || val <= 0 || val > 100) return;
    await savePercentageOptions([...percentageOptions, val]);
    setNewPct('');
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex items-center gap-2">
        <Package className="h-5 w-5 text-orange-600" />
        <div>
          <h2 className="text-base font-bold text-slate-900">Subscription Packages &amp; Commission Billing</h2>
          <p className="text-xs text-slate-500">
            Manage Basic (₹999), Pro (₹1,499), and Premium (₹2,499) 30-day packages and per-order percentage partners
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl bg-emerald-50 p-3">
          <div className="text-xs text-emerald-700 font-semibold">Commission Paid</div>
          <div className="text-xl font-extrabold text-emerald-900">₹{Number(stats.totalCommissionPaid || 0).toFixed(2)}</div>
        </div>
        <div className="rounded-xl bg-rose-50 p-3">
          <div className="text-xs text-rose-700 font-semibold">Commission Due</div>
          <div className="text-xl font-extrabold text-rose-900">₹{Number(stats.totalCommissionDue || 0).toFixed(2)}</div>
        </div>
        <div className="rounded-xl bg-indigo-50 p-3">
          <div className="text-xs text-indigo-700 font-semibold">Package Partners</div>
          <div className="text-xl font-extrabold text-indigo-900">{stats.packagePartners || 0}</div>
        </div>
        <div className="rounded-xl bg-amber-50 p-3">
          <div className="text-xs text-amber-700 font-semibold">Percentage Partners</div>
          <div className="text-xl font-extrabold text-amber-900">{stats.percentagePartners || 0}</div>
        </div>
      </div>

      {msg && <div className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{msg}</div>}

      {/* Partner Per-Order Percentage Options */}
      <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-900">Partner Percentage Billing Options</div>
            <div className="text-[11px] text-slate-500">
              These percentage presets are shown to Admin, INMY Managers, and INMY Staff when creating a partner
            </div>
          </div>
          <form onSubmit={handleAddPct} className="flex items-center gap-2">
            <input
              type="number"
              step="0.1"
              min="0.1"
              max="100"
              required
              placeholder="e.g. 0.5 or 1.5"
              value={newPct}
              onChange={(e) => setNewPct(e.target.value)}
              className="w-32 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700">
              <Plus className="h-3.5 w-3.5" /> Add %
            </button>
          </form>
        </div>
        <div className="flex flex-wrap gap-2">
          {percentageOptions.map((pct) => (
            <span key={pct} className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-white px-3 py-1 text-xs font-bold text-indigo-900">
              {pct}% per bill
              {percentageOptions.length > 1 && (
                <button
                  type="button"
                  onClick={() => savePercentageOptions(percentageOptions.filter((x) => x !== pct))}
                  className="text-slate-400 hover:text-rose-600"
                  title="Remove option"
                >
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
      </div>

      <form onSubmit={handleCreate} className="grid gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-6">
        <input
          required
          placeholder="New Package Name *"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
        />
        <select
          value={form.billingCycle}
          onChange={(e) => setForm({ ...form, billingCycle: e.target.value })}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
        >
          <option value="monthly">Monthly</option>
          <option value="yearly">Yearly</option>
          <option value="pay_per_bill">Pay Per Bill</option>
        </select>
        <input
          type="number"
          min="0"
          required
          placeholder="Price (₹) *"
          value={form.price}
          onChange={(e) => setForm({ ...form, price: e.target.value })}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
        />
        <input
          type="number"
          min="0"
          step="any"
          required
          placeholder="Per-Bill Fee (₹1)"
          value={form.perBillFee}
          onChange={(e) => setForm({ ...form, perBillFee: e.target.value })}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
        />
        <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white">
          <Plus className="h-3.5 w-3.5" /> Add Package
        </button>
      </form>

      <div className="space-y-2.5">
        {packages.map((pkg) => (
          <div key={pkg._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5">
            <div>
              <div className="text-sm font-bold text-slate-900">
                {pkg.name} {pkg.isRecommended && <span className="ml-1 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] text-white">Recommended</span>}
              </div>
              <div className="text-xs text-slate-600">
                {pkg.monthlyBillLimit || '∞'} Monthly Bills • {pkg.staffLimit || '∞'} Staff Logins • {pkg.durationDays || 30} Days Validity • All Software Features: Yes
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="text-slate-500">Price ₹</label>
              <input
                type="number"
                defaultValue={pkg.price}
                onBlur={(e) => Number(e.target.value) !== pkg.price && updatePkg(pkg, { price: Number(e.target.value) })}
                className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold"
              />
              <label className="text-slate-500">Per Bill ₹</label>
              <input
                type="number"
                step="any"
                defaultValue={pkg.perBillFee}
                onBlur={(e) => Number(e.target.value) !== pkg.perBillFee && updatePkg(pkg, { perBillFee: Number(e.target.value) })}
                className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold"
              />
              <button
                type="button"
                onClick={() => updatePkg(pkg, { isActive: !pkg.isActive })}
                className={`rounded-lg px-2.5 py-1 font-semibold ${pkg.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}
              >
                {pkg.isActive ? 'Active' : 'Disabled'}
              </button>
              <button type="button" onClick={() => deletePkg(pkg)} className="p-1 text-slate-400 hover:text-rose-600">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
