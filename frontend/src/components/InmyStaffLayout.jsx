import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BadgeIndianRupee, Bell, BookOpen, Briefcase, FileText, Layers, LayoutDashboard, LifeBuoy, LogOut, Menu, PhoneCall, Store, UserCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { resolveMediaUrl } from '../lib/api';

export default function InmyStaffLayout() {
  const { inmyStaff, logoutInmyStaff } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isBoomika = String(inmyStaff?.username || '').toLowerCase() === 'boomika';

  const navItems = [
    { to: '/inmy-staff/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/inmy-staff/partners', label: 'My Registered Shops', icon: Store },
    { to: '/inmy-staff/followups', label: 'Daily Follow-Ups', icon: PhoneCall },
    { to: '/inmy-staff/product-management', label: 'Product Management', icon: Briefcase },
    ...(isBoomika
      ? [{ to: '/inmy-staff/product-billing', label: 'InMyProductBilling', icon: FileText }]
      : []),
    { to: '/inmy-staff/tasks', label: 'Tasks & Notifications', icon: Bell },
    { to: '/inmy-staff/demo-cards', label: 'Admin Demo URLs', icon: Layers },
    { to: '/inmy-staff/quick-support', label: 'Quick Support', icon: LifeBuoy },
    { to: '/inmy-staff/demo-portals', label: 'Portals (Demo)', icon: Layers },
    ...(inmyStaff?.permissions?.viewEarnings !== false
      ? [{ to: '/inmy-staff/earnings', label: 'Earnings & Payouts', icon: BadgeIndianRupee }]
      : []),
    { to: '/inmy-staff/notebook', label: 'My Private Notebook', icon: BookOpen },
    { to: '/inmy-staff/profile', label: 'My Profile & Photo', icon: UserCheck },
  ];

  function handleLogout() {
    logoutInmyStaff();
    navigate('/inmy-staff/login');
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-slate-900 text-slate-100 transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col items-center border-b border-slate-800 px-5 py-5 text-center relative">
          <button onClick={() => setSidebarOpen(false)} className="absolute right-3 top-3 rounded-lg p-1 text-slate-400 lg:hidden">
            <X className="h-5 w-5" />
          </button>
          {inmyStaff?.photoUrl ? (
            <img src={resolveMediaUrl(inmyStaff.photoUrl)} alt={inmyStaff.name} className="h-14 w-14 rounded-full object-cover border-2 border-violet-300" />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-orange-600 text-white">
              <UserCheck className="h-6 w-6" />
            </div>
          )}
          <span className="mt-2 rounded-full border border-violet-300 bg-violet-100 px-2.5 py-0.5 text-[10px] font-bold text-violet-900 shadow-[0_4px_12px_rgba(167,139,250,0.6)]">
            INMY Staff
          </span>
          <div className="mt-1.5 truncate text-sm font-bold text-white">{inmyStaff?.name || 'INMY Staff'}</div>
          <div className="truncate text-[11px] text-slate-400">@{inmyStaff?.username}</div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active ? 'bg-orange-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-3">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-400 hover:bg-slate-800 transition"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <button onClick={() => setSidebarOpen(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100">
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-bold text-slate-900">INMY Staff Portal</span>
          <span className="text-xs text-slate-500">{inmyStaff?.commissionPercentage ?? 10}%</span>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
