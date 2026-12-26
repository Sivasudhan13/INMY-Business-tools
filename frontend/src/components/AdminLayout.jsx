import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BookOpen,
  Briefcase,
  FileText,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  PhoneCall,
  Pill,
  Settings,
  ShieldCheck,
  Store,
  UserCheck,
  UserCog,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { resolveMediaUrl } from '../lib/api';

const navItems = [
  { to: '/admin/dashboard', label: 'Main Overview', icon: LayoutDashboard },
  { to: '/admin/partners', label: 'Partner Management', icon: Store },
  { to: '/admin/inmy-managers', label: 'INMY Managers', icon: UserCog },
  { to: '/admin/inmy-staff', label: 'INMY Staff & Payouts', icon: UserCheck },
  { to: '/admin/followups', label: 'Daily Follow-Ups', icon: PhoneCall },
  { to: '/admin/product-management', label: 'Product Management', icon: Briefcase },
  { to: '/admin/billing-history', label: 'Product Billing History', icon: FileText },
  { to: '/admin/demo-portals', label: 'Portals (Demo)', icon: Layers },
  { to: '/admin/monitoring/medical', label: 'Medical Monitoring', icon: Pill },
  { to: '/admin/monitoring/restaurant', label: 'Restaurant Monitoring', icon: UtensilsCrossed },
  { to: '/admin/reports', label: 'Reports & Analytics', icon: BarChart3 },
  { to: '/admin/audit-logs', label: 'Security & Audit Logs', icon: Activity },
  { to: '/admin/notebook', label: 'My Private Notebook', icon: BookOpen },
  { to: '/admin/settings', label: 'Platform Settings', icon: Settings },
];

export default function AdminLayout() {
  const { admin, logoutAdmin } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  function handleLogout() {
    logoutAdmin();
    navigate('/admin/login');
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
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            {admin?.photoUrl ? (
              <img
                src={resolveMediaUrl(admin.photoUrl)}
                alt={admin.name || 'Admin'}
                className="h-9 w-9 shrink-0 rounded-full object-cover border border-orange-400"
              />
            ) : (
              <ShieldCheck className="h-6 w-6 shrink-0 text-orange-400" />
            )}
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-white">{admin?.name || 'INMY Admin'}</div>
              <div className="truncate text-[11px] text-slate-400">Multi-Business Platform</div>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              location.pathname === item.to ||
              (item.to === '/admin/partners' && location.pathname.startsWith('/admin/partners/'));
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-orange-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-3">
          <div className="mb-2 rounded-xl bg-slate-800/80 px-3 py-2">
            <div className="truncate text-xs font-semibold text-white">{admin?.name}</div>
            <div className="truncate text-[11px] text-slate-400">{admin?.email}</div>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-400 hover:bg-rose-950/50 transition"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <button
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-bold text-slate-900">INMY Admin Dashboard</span>
          <div className="w-8" />
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
