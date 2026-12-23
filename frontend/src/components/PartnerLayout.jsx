import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Boxes,
  FileText,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Receipt,
  Settings,
  StickyNote,
  Truck,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import SubscriptionGate from './SubscriptionGate';

const navItems = [
  { to: '/partner/dashboard', label: 'Dashboard', icon: LayoutDashboard, perm: null },
  { to: '/partner/pos', label: 'POS Billing', icon: Receipt, perm: 'billing' },
  { to: '/partner/inventory', label: 'Inventory', icon: Boxes, perm: 'inventory' },
  { to: '/partner/menu', label: 'Menu Management', icon: UtensilsCrossed, perm: 'inventory' },
  { to: '/partner/crm', label: 'Customers / CRM', icon: Users, perm: 'customerManagement' },
  { to: '/partner/erp', label: 'ERP / Purchases', icon: Truck, perm: 'purchase' },
  { to: '/partner/bills', label: 'Bills History', icon: FileText, perm: 'bills' },
  { to: '/partner/reports', label: 'Sales Reports', icon: BarChart3, perm: 'reports' },
  { to: '/partner/sticky-notes', label: 'Sticky Notes', icon: StickyNote, perm: null },
  { to: '/partner/settings', label: 'Settings', icon: Settings, perm: 'settings' },
  { to: '/partner/business-tools', label: 'Business Tools', icon: Lock, perm: 'businessTools' },
];

export default function PartnerLayout() {
  const { partner, staff, logoutPartner } = useAuth();
  const visibleNav = navItems.filter((item) => {
    if (!staff || staff.role === 'Owner' || !item.perm) return true;
    return !!staff.permissions?.[item.perm];
  });
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  function handleLogout() {
    logoutPartner();
    navigate('/partner/login');
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-slate-900">
              {partner?.restaurantName || 'Partner POS'}
            </div>
            <div className="truncate text-xs text-slate-500">
              {staff ? `Staff: ${staff.name} (${staff.role})` : 'INMY Local Restaurant Bill'}
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-orange-600 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <div className="mb-2 rounded-xl bg-slate-50 px-3 py-2">
            <div className="truncate text-xs font-semibold text-slate-800">
              {partner?.ownerName}
            </div>
            <div className="truncate text-[11px] text-slate-500">@{partner?.username}</div>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50 transition"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <button
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="truncate text-sm font-bold text-slate-900">
            {partner?.restaurantName}
          </span>
          <Link
            to="/partner/pos"
            className="rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white"
          >
            POS
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <SubscriptionGate onLogout={handleLogout}>
            <Outlet />
          </SubscriptionGate>
        </main>
      </div>
    </div>
  );
}
