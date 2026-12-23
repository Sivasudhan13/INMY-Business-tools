import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Layers, Search, Sparkles } from 'lucide-react';
import { apiRequest, setToken } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { BUSINESS_CATALOG_55, BUSINESS_GROUPS, COLOR_CLASSES } from '../lib/businessCatalog55';

export default function DemoPortalsShowcase({ role = 'admin' }) {
  const { setPartner } = useAuth();
  const navigate = useNavigate();
  const [groupFilter, setGroupFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [openingKey, setOpeningKey] = useState('');
  const [error, setError] = useState('');

  const q = search.trim().toLowerCase();
  const visible = BUSINESS_CATALOG_55.filter((p) => {
    if (groupFilter !== 'all' && p.group !== groupFilter) return false;
    if (q && !p.name.toLowerCase().includes(q) && !p.specialFeature.toLowerCase().includes(q)) return false;
    return true;
  });

  async function openDemo(businessType) {
    setError('');
    setOpeningKey(businessType);
    try {
      const res = await apiRequest('/auth/demo-portal-login', {
        method: 'POST',
        role,
        body: { businessType },
      });
      setToken('partner', res.token);
      setPartner(res.partner);
      if (businessType === 'medical') navigate('/medical/pos');
      else if (businessType === 'restaurant') navigate('/partner/pos');
      else navigate(`/${businessType}/pos`);
    } catch (err) {
      setError(err.message);
    } finally {
      setOpeningKey('');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-violet-100 p-3 text-violet-700">
            <Layers className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Customer Demo Showcase Portals</h1>
            <p className="text-xs text-slate-500">
              Open any of the 55 business portals in free Demo Mode to showcase to customers (no payment required).
            </p>
          </div>
        </div>
      </div>

      {error && <div className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs text-rose-700">{error}</div>}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search 55 business portals..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {BUSINESS_GROUPS.map((g) => (
            <button
              key={g.key}
              type="button"
              onClick={() => setGroupFilter(g.key)}
              className={`rounded-xl px-3 py-2 text-xs font-bold ${
                groupFilter === g.key ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {visible.map((portal) => {
          const cls = COLOR_CLASSES[portal.color] || COLOR_CLASSES.indigo;
          const isBusy = openingKey === portal.key;
          return (
            <div key={portal.key} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    Free Demo
                  </span>
                  <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                </div>
                <h2 className="mt-2 text-sm font-bold text-slate-900">{portal.name}</h2>
                <p className="mt-1 text-[11px] text-slate-500">{portal.specialFeature}</p>
              </div>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => openDemo(portal.key)}
                className={`mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white transition ${cls.primaryBtn}`}
              >
                {isBusy ? 'Opening Demo...' : 'Open Demo Portal'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
