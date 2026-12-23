import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  ClipboardCheck,
  FileText,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Pill,
  Receipt,
  Settings,
  ShoppingBag,
  StickyNote,
  Truck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import SubscriptionGate from './SubscriptionGate';

const navItems = [
  { to: '/medical/dashboard', label: 'Dashboard', icon: LayoutDashboard, perm: null },
  { to: '/medical/pos', label: 'POS Billing', icon: Receipt, perm: 'billing' },
  { to: '/medical/medicines', label: 'Medicine Master', icon: Pill, perm: 'inventory' },
  { to: '/medical/inventory', label: 'Inventory', icon: Boxes, perm: 'inventory' },
  { to: '/medical/batches', label: 'Batch Management', icon: Layers, perm: 'inventory' },
  { to: '/medical/expiry', label: 'Expiry Management', icon: AlertTriangle, perm: 'inventory' },
  { to: '/medical/purchases', label: 'Purchases', icon: ShoppingBag, perm: 'purchase' },
  { to: '/medical/suppliers', label: 'Suppliers', icon: Truck, perm: 'purchase' },
  { to: '/medical/customers', label: 'Customers / CRM', icon: Users, perm: 'customerManagement' },
  { to: '/medical/prescriptions', label: 'Prescriptions', icon: ClipboardCheck, perm: 'prescriptionVerification' },
  { to: '/medical/bills', label: 'Bills History', icon: FileText, perm: 'bills' },
  { to: '/medical/reports', label: 'Sales Reports', icon: BarChart3, perm: 'reports' },
  { to: '/medical/sticky-notes', label: 'Sticky Notes', icon: StickyNote, perm: null },
  { to: '/medical/staff', label: 'Staff Management', icon: UserCog, perm: 'settings' },
  { to: '/medical/settings', label: 'Settings', icon: Settings, perm: 'settings' },
  { to: '/medical/business-tools', label: 'Business Tools', icon: Lock, perm: 'businessTools' },
];

export default function MedicalLayout() {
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
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-slate-900">
              {partner?.restaurantName || 'Medical Store'}
            </div>
            <div className="truncate text-[11px] font-medium text-teal-700">
              {staff ? `Staff: ${staff.name} (${staff.role})` : 'INMY Pharmacy POS'}
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto p-2.5">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-teal-600 text-white shadow-sm'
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
              {staff ? `${staff.name} (${staff.role})` : partner?.ownerName}
            </div>
            <div className="truncate text-[11px] text-slate-500">
              DL: {partner?.medicalDetails?.pharmacyLicenseNumber || 'Pharmacy'}
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition"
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
          <span className="truncate text-sm font-bold text-slate-900">
            {partner?.restaurantName}
          </span>
          <Link
            to="/medical/pos"
            className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white"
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
