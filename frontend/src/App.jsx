import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Home from './pages/Home';
import { BUSINESS_CATALOG_55 } from './lib/businessCatalog55';
import PartnerLayout from './components/PartnerLayout';
import MedicalLayout from './components/MedicalLayout';
import StoreLayout from './components/StoreLayout';
import AdminLayout from './components/AdminLayout';
import PartnerLogin from './pages/partner/PartnerLogin';
import PartnerDashboard from './pages/partner/PartnerDashboard';
import PartnerPOS from './pages/partner/PartnerPOS';
import PartnerInventory from './pages/partner/PartnerInventory';
import PartnerMenu from './pages/partner/PartnerMenu';
import PartnerBills from './pages/partner/PartnerBills';
import PartnerReports from './pages/partner/PartnerReports';
import PartnerSettings from './pages/partner/PartnerSettings';
import StorePOS from './pages/store/StorePOS';
import StoreCatalog from './pages/store/StoreCatalog';
import StoreCRM from './pages/store/StoreCRM';
import StoreERP from './pages/store/StoreERP';
import BusinessTools from './pages/common/BusinessTools';
import PublicInvoicePage from './pages/common/PublicInvoicePage';
import MedicalDashboard from './pages/medical/MedicalDashboard';
import MedicalPOS from './pages/medical/MedicalPOS';
import MedicalMedicines from './pages/medical/MedicalMedicines';
import MedicalInventory from './pages/medical/MedicalInventory';
import MedicalBatches from './pages/medical/MedicalBatches';
import MedicalExpiry from './pages/medical/MedicalExpiry';
import MedicalPurchases from './pages/medical/MedicalPurchases';
import MedicalSuppliers from './pages/medical/MedicalSuppliers';
import MedicalCustomers from './pages/medical/MedicalCustomers';
import MedicalPrescriptions from './pages/medical/MedicalPrescriptions';
import MedicalBills from './pages/medical/MedicalBills';
import MedicalReports from './pages/medical/MedicalReports';
import MedicalStaff from './pages/medical/MedicalStaff';
import MedicalSettings from './pages/medical/MedicalSettings';
import AdminLogin from './pages/admin/AdminLogin';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminPartners from './pages/admin/AdminPartners';
import AdminPartnerDetail from './pages/admin/AdminPartnerDetail';
import AdminMedicalMonitoring from './pages/admin/AdminMedicalMonitoring';
import AdminRestaurantMonitoring from './pages/admin/AdminRestaurantMonitoring';
import AdminAuditLogs from './pages/admin/AdminAuditLogs';
import AdminReports from './pages/admin/AdminReports';
import AdminSettings from './pages/admin/AdminSettings';
import AdminInmyStaff from './pages/admin/AdminInmyStaff';
import AdminInmyManagers from './pages/admin/AdminInmyManagers';
import PersonalNotebook from './components/PersonalNotebook';
import DemoPortalsShowcase from './components/DemoPortalsShowcase';
import InmyStaffLayout from './components/InmyStaffLayout';
import InmyStaffLogin from './pages/inmyStaff/InmyStaffLogin';
import InmyStaffDashboard from './pages/inmyStaff/InmyStaffDashboard';
import InmyStaffPartners from './pages/inmyStaff/InmyStaffPartners';
import InmyStaffEarnings from './pages/inmyStaff/InmyStaffEarnings';
import InmyStaffProfile from './pages/inmyStaff/InmyStaffProfile';
import InmyStaffTasksAndAlerts from './pages/inmyStaff/InmyStaffTasksAndAlerts';
import InmyManagerLayout from './components/InmyManagerLayout';
import InmyManagerLogin from './pages/inmyManager/InmyManagerLogin';
import InmyManagerDashboard from './pages/inmyManager/InmyManagerDashboard';
import InmyManagerStaffAndStores from './pages/inmyManager/InmyManagerStaffAndStores';
import InmyManagerTasksAndAlerts from './pages/inmyManager/InmyManagerTasksAndAlerts';
import InmyManagerProfile from './pages/inmyManager/InmyManagerProfile';
import InMyProductBilling from './pages/inmyManager/InMyProductBilling';
import InmyStaffDemoCards from './pages/inmyStaff/InmyStaffDemoCards';
import InmyStaffQuickSupport from './pages/inmyStaff/InmyStaffQuickSupport';
import FollowUpsPanel from './components/FollowUpsPanel';
import ProductManagementPanel from './components/ProductManagementPanel';
import ProductBillingHistoryPanel from './components/ProductBillingHistoryPanel';

const STORE_TYPES = Array.from(
  new Set([
    'retail',
    'services',
    ...BUSINESS_CATALOG_55.filter((b) => b.key !== 'restaurant' && b.key !== 'medical').map((b) => b.key),
  ])
);

function getPortalHome(businessType) {
  if (businessType === 'medical') return '/medical/pos';
  if (STORE_TYPES.includes(businessType)) return `/${businessType}/pos`;
  return '/partner/pos';
}

function getLoginPath(businessType) {
  return businessType === 'medical' ? '/partner/pharmacy/login' : `/partner/${businessType}/login`;
}

function ProtectedBusiness({ expectedType, children }) {
  const { partner, loading } = useAuth();
  if (loading) return <div className="p-8 text-sm text-slate-500">Loading...</div>;
  if (!partner) return <Navigate to={getLoginPath(expectedType)} replace />;
  const actual = partner.businessType || 'restaurant';
  if (actual !== expectedType) {
    return <Navigate to={getPortalHome(actual)} replace />;
  }
  return children;
}

function ProtectedAdmin({ children }) {
  const { admin, loading } = useAuth();
  if (loading) return <div className="p-8 text-sm text-slate-500">Loading...</div>;
  if (!admin) return <Navigate to="/admin/login" replace />;
  return children;
}

function ProtectedInmyStaff({ children }) {
  const { inmyStaff, loading } = useAuth();
  if (loading) return <div className="p-8 text-sm text-slate-500">Loading...</div>;
  if (!inmyStaff) return <Navigate to="/inmy-staff/login" replace />;
  return children;
}

function ProtectedInmyManager({ children }) {
  const { inmyManager, loading } = useAuth();
  if (loading) return <div className="p-8 text-sm text-slate-500">Loading...</div>;
  if (!inmyManager) return <Navigate to="/inmy-manager/login" replace />;
  return children;
}

const EXTRA_STORE_TYPES_REMOVED = true;

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/invoice/:invoiceId" element={<PublicInvoicePage />} />

          {/* Dedicated Partner Portal Logins */}
          <Route path="/partner/login" element={<Navigate to="/" replace />} />
          <Route path="/partner/restaurant/login" element={<PartnerLogin portalType="restaurant" />} />
          <Route path="/partner/pharmacy/login" element={<PartnerLogin portalType="pharmacy" />} />
          <Route path="/partner/retail/login" element={<PartnerLogin portalType="retail" />} />
          <Route path="/partner/grocery/login" element={<PartnerLogin portalType="grocery" />} />
          <Route path="/partner/bakery/login" element={<PartnerLogin portalType="bakery" />} />
          <Route path="/partner/electronics/login" element={<PartnerLogin portalType="electronics" />} />
          <Route path="/partner/salon/login" element={<PartnerLogin portalType="salon" />} />
          <Route path="/partner/services/login" element={<PartnerLogin portalType="services" />} />
          {STORE_TYPES.filter((t) => !['retail', 'grocery', 'bakery', 'electronics', 'salon', 'services'].includes(t)).map((t) => (
            <Route key={t} path={`/partner/${t}/login`} element={<PartnerLogin portalType={t} />} />
          ))}

          {/* Restaurant Partner Routes */}
          <Route
            path="/partner"
            element={
              <ProtectedBusiness expectedType="restaurant">
                <PartnerLayout />
              </ProtectedBusiness>
            }
          >
            <Route index element={<Navigate to="/partner/pos" replace />} />
            <Route path="dashboard" element={<PartnerDashboard />} />
            <Route path="pos" element={<PartnerPOS />} />
            <Route path="inventory" element={<PartnerInventory />} />
            <Route path="menu" element={<PartnerMenu />} />
            <Route path="crm" element={<StoreCRM businessType="restaurant" />} />
            <Route path="erp" element={<StoreERP />} />
            <Route path="bills" element={<PartnerBills />} />
            <Route path="reports" element={<PartnerReports />} />
            <Route path="sticky-notes" element={<PersonalNotebook role="partner" />} />
            <Route path="settings" element={<PartnerSettings />} />
            <Route path="business-tools" element={<BusinessTools />} />
          </Route>

          {/* Dedicated Store Portals (Retail, Grocery, Bakery, Electronics, Salon) */}
          {STORE_TYPES.map((type) => (
            <Route
              key={type}
              path={`/${type}`}
              element={
                <ProtectedBusiness expectedType={type}>
                  <StoreLayout businessType={type} />
                </ProtectedBusiness>
              }
            >
              <Route index element={<Navigate to={`/${type}/pos`} replace />} />
              <Route path="dashboard" element={<PartnerDashboard />} />
              <Route path="pos" element={<StorePOS businessType={type} />} />
              <Route path="catalog" element={<StoreCatalog businessType={type} />} />
              <Route path="inventory" element={<PartnerInventory />} />
              <Route path="crm" element={<StoreCRM businessType={type} />} />
              <Route path="erp" element={<StoreERP />} />
              <Route path="bills" element={<PartnerBills />} />
              <Route path="reports" element={<PartnerReports />} />
              <Route path="sticky-notes" element={<PersonalNotebook role="partner" />} />
              <Route path="settings" element={<PartnerSettings />} />
              <Route path="business-tools" element={<BusinessTools />} />
            </Route>
          ))}

          {/* Medical Store (Pharmacy) Partner Routes */}
          <Route
            path="/medical"
            element={
              <ProtectedBusiness expectedType="medical">
                <MedicalLayout />
              </ProtectedBusiness>
            }
          >
            <Route index element={<Navigate to="/medical/pos" replace />} />
            <Route path="dashboard" element={<MedicalDashboard />} />
            <Route path="pos" element={<MedicalPOS />} />
            <Route path="medicines" element={<MedicalMedicines />} />
            <Route path="inventory" element={<MedicalInventory />} />
            <Route path="batches" element={<MedicalBatches />} />
            <Route path="expiry" element={<MedicalExpiry />} />
            <Route path="purchases" element={<MedicalPurchases />} />
            <Route path="suppliers" element={<MedicalSuppliers />} />
            <Route path="customers" element={<MedicalCustomers />} />
            <Route path="prescriptions" element={<MedicalPrescriptions />} />
            <Route path="bills" element={<MedicalBills />} />
            <Route path="reports" element={<MedicalReports />} />
            <Route path="sticky-notes" element={<PersonalNotebook role="partner" />} />
            <Route path="staff" element={<MedicalStaff />} />
            <Route path="settings" element={<MedicalSettings />} />
            <Route path="business-tools" element={<BusinessTools />} />
          </Route>

          {/* Admin Routes */}
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route
            path="/admin"
            element={
              <ProtectedAdmin>
                <AdminLayout />
              </ProtectedAdmin>
            }
          >
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="partners" element={<AdminPartners />} />
            <Route path="partners/:id" element={<AdminPartnerDetail />} />
            <Route path="inmy-managers" element={<AdminInmyManagers />} />
            <Route path="inmy-staff" element={<AdminInmyStaff />} />
            <Route path="followups" element={<FollowUpsPanel role="admin" />} />
            <Route path="product-management" element={<ProductManagementPanel role="admin" />} />
            <Route path="billing-history" element={<ProductBillingHistoryPanel role="admin" />} />
            <Route path="demo-portals" element={<DemoPortalsShowcase role="admin" />} />
            <Route path="monitoring/medical" element={<AdminMedicalMonitoring />} />
            <Route path="monitoring/restaurant" element={<AdminRestaurantMonitoring />} />
            <Route path="reports" element={<AdminReports />} />
            <Route path="audit-logs" element={<AdminAuditLogs />} />
            <Route path="notebook" element={<PersonalNotebook role="admin" />} />
            <Route path="settings" element={<AdminSettings />} />
          </Route>

          {/* INMY Field Staff Portal */}
          <Route path="/inmy-staff/login" element={<InmyStaffLogin />} />
          <Route
            path="/inmy-staff"
            element={
              <ProtectedInmyStaff>
                <InmyStaffLayout />
              </ProtectedInmyStaff>
            }
          >
            <Route index element={<Navigate to="/inmy-staff/dashboard" replace />} />
            <Route path="dashboard" element={<InmyStaffDashboard />} />
            <Route path="partners" element={<InmyStaffPartners />} />
            <Route path="followups" element={<FollowUpsPanel role="inmy_staff" />} />
            <Route path="product-management" element={<ProductManagementPanel role="inmy_staff" />} />
            <Route path="product-billing" element={<InMyProductBilling role="inmy_staff" />} />
            <Route path="tasks" element={<InmyStaffTasksAndAlerts />} />
            <Route path="demo-cards" element={<InmyStaffDemoCards />} />
            <Route path="quick-support" element={<InmyStaffQuickSupport />} />
            <Route path="demo-portals" element={<DemoPortalsShowcase role="inmy_staff" />} />
            <Route path="earnings" element={<InmyStaffEarnings />} />
            <Route path="notebook" element={<PersonalNotebook role="inmy_staff" />} />
            <Route path="profile" element={<InmyStaffProfile />} />
          </Route>

          {/* INMY Manager Portal */}
          <Route path="/inmy-manager/login" element={<InmyManagerLogin />} />
          <Route
            path="/inmy-manager"
            element={
              <ProtectedInmyManager>
                <InmyManagerLayout />
              </ProtectedInmyManager>
            }
          >
            <Route index element={<Navigate to="/inmy-manager/dashboard" replace />} />
            <Route path="dashboard" element={<InmyManagerDashboard />} />
            <Route path="team" element={<InmyManagerStaffAndStores />} />
            <Route path="followups" element={<FollowUpsPanel role="inmy_manager" />} />
            <Route path="product-management" element={<ProductManagementPanel role="inmy_manager" />} />
            <Route path="product-billing" element={<InMyProductBilling />} />
            <Route path="tasks" element={<InmyManagerTasksAndAlerts />} />
            <Route path="demo-portals" element={<DemoPortalsShowcase role="inmy_manager" />} />
            <Route path="notebook" element={<PersonalNotebook role="inmy_manager" />} />
            <Route path="profile" element={<InmyManagerProfile />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
