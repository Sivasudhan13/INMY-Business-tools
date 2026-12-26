import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, BookOpen, Briefcase, FileText, Layers, LayoutDashboard, LogOut, Menu, PhoneCall, UserCog, Users, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { resolveMediaUrl } from '../lib/api';

export default function InmyManagerLayout() {
  const { inmyManager, logoutInmyManager } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = [
    { to: '/inmy-manager/dashboard', label: 'Full Overview & Profit', icon: LayoutDashboard },
    { to: '/inmy-manager/team', label: 'INMY Staff & Stores', icon: Users },
    { to: '/inmy-manager/followups', label: 'Daily Follow-Ups', icon: PhoneCall },
    { to: '/inmy-manager/product-billing', label: 'InMyProductBilling', icon: FileText },
    { to: '/inmy-manager/product-management', label: 'Product Management', icon: Briefcase },
    { to: '/inmy-manager/tasks', label: 'Tasks & Notifications', icon: Bell },
    { to: '/inmy-manager/demo-portals', label: 'Portals (Demo)', icon: Layers },
    { to: '/inmy-manager/notebook', label: 'My Private Notebook', icon: BookOpen },
    { to: '/inmy-manager/profile', label: 'My Profile & Photo', icon: UserCog },
  ];

  function handleLogout() {
    logoutInmyManager();
    navigate('/inmy-manager/login');
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      {sidebarOpen && (
        <div className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-slate-950 text-slate-100 transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col items-center border-b border-slate-800 px-5 py-5 text-center relative">
          <button onClick={() => setSidebarOpen(false)} className="absolute right-3 top-3 rounded-lg p-1 text-slate-400 lg:hidden">
            <X className="h-5 w-5" />
          </button>
          {inmyManager?.photoUrl ? (
            <img src={resolveMediaUrl(inmyManager.photoUrl)} alt={inmyManager.name} className="h-16 w-16 rounded-full object-cover border-2 border-violet-400" />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-violet-600 text-white">
              <UserCog className="h-7 w-7" />
            </div>
          )}
          <span className="mt-2 rounded-full border border-violet-300 bg-violet-100 px-3 py-0.5 text-[10px] font-bold text-violet-900 shadow-[0_4px_14px_rgba(167,139,250,0.65)]">
            {inmyManager?.roleTitle || 'INMY Manager'}
          </span>
          <div className="mt-2 text-sm font-bold text-white">{inmyManager?.name || 'Manager'}</div>
          <div className="text-[11px] text-slate-400">@{inmyManager?.username}</div>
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
                  active ? 'bg-violet-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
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
            className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-400 hover:bg-slate-900 transition"
          >
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <button onClick={() => setSidebarOpen(true)} className="rounded-lg p-2 text-slate-600">
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-bold text-slate-900">INMY Manager Portal</span>
          <span className="text-xs font-semibold text-violet-700">{inmyManager?.name}</span>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
