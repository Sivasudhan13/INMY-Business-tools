import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Receipt, Search, ShieldCheck, Store } from 'lucide-react';
import { BUSINESS_CATALOG_55, BUSINESS_GROUPS, COLOR_CLASSES } from '../lib/businessCatalog55';

export default function Home() {
  const [groupFilter, setGroupFilter] = useState('all');
  const [search, setSearch] = useState('');

  const q = search.trim().toLowerCase();
  const visiblePortals = BUSINESS_CATALOG_55.filter((p) => {
    if (groupFilter !== 'all' && p.group !== groupFilter) return false;
    if (q && !p.name.toLowerCase().includes(q) && !p.specialFeature.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-7xl">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-lg">
            <Receipt className="h-7 w-7" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            INMY 55-Business &amp; Service Billing Platform
          </h1>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Select from 55 specialized Product &amp; Service portals and click <span className="font-semibold">Continue</span>.
          </p>

          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <Link
              to="/inmy-staff/login"
              className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-4 py-2 text-xs font-bold text-orange-900 hover:bg-orange-600 hover:text-white transition"
            >
              INMY Field Staff Portal
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/inmy-manager/login"
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-4 py-2 text-xs font-bold text-violet-900 hover:bg-violet-600 hover:text-white transition shadow-[0_3px_10px_rgba(167,139,250,0.35)]"
            >
              INMY Manager Portal (Pavi)
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/admin/login"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-900 hover:text-white transition"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              INMY Main Admin
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mx-auto mt-5 max-w-md relative">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search 55 businesses (e.g. Jewellery, Salon, Clinic, Tyre)..."
              className="w-full rounded-2xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm shadow-xs focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="mt-4 flex flex-wrap justify-center gap-1.5">
            {BUSINESS_GROUPS.map((g) => (
              <button
                key={g.key}
                type="button"
                onClick={() => setGroupFilter(g.key)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  groupFilter === g.key
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {visiblePortals.map((portal, idx) => {
            const cls = COLOR_CLASSES[portal.color] || COLOR_CLASSES.indigo;
            const loginPath = portal.loginPath || `/partner/${portal.key}/login`;
            return (
              <div
                key={portal.key}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-slate-400 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className={`inline-flex rounded-xl p-2 text-white ${cls.badgeBg}`}>
                      <Store className="h-4 w-4" />
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                      #{idx + 1}
                    </span>
                  </div>
                  <h2 className="mt-3 text-base font-bold text-slate-900">{portal.name}</h2>
                  <div className="mt-1.5 inline-block rounded-lg bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                    {portal.specialFeature}
                  </div>
                </div>

                <Link
                  to={loginPath}
                  className={`mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white transition ${cls.primaryBtn}`}
                >
                  Continue
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            );
          })}
        </div>

        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <Link
            to="/inmy-staff/login"
            className="inline-flex items-center gap-2.5 rounded-2xl border border-orange-200 bg-orange-50 px-6 py-3.5 text-sm font-semibold text-orange-900 shadow-xs transition hover:bg-orange-600 hover:text-white"
          >
            INMY Field Staff Portal
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/admin/login"
            className="inline-flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 shadow-xs transition hover:border-slate-900 hover:bg-slate-900 hover:text-white"
          >
            <ShieldCheck className="h-5 w-5" />
            INMY Main Admin Control Panel
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
