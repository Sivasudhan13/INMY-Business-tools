import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Apple,
  Cpu,
  Croissant,
  Pill,
  Scissors,
  ShoppingBag,
  Store,
  UtensilsCrossed,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { BUSINESS_CATALOG_55, COLOR_CLASSES } from '../../lib/businessCatalog55';

const EXISTING_DEMOS = {
  grocery: { u: 'freshmart', p: 'Grocery@123' },
  bakery: { u: 'sweetcrust', p: 'Bakery@123' },
  electronics: { u: 'techzone', p: 'Tech@123' },
  salon: { u: 'glowsalon', p: 'Salon@123' },
};

const GENERATED_PORTALS = Object.fromEntries(
  BUSINESS_CATALOG_55.filter((b) => b.key !== 'restaurant' && b.key !== 'medical').map((b) => {
    const cls = COLOR_CLASSES[b.color] || COLOR_CLASSES.indigo;
    const demo = EXISTING_DEMOS[b.key] || { u: `${b.key}_demo`, p: 'Demo@123' };
    return [
      b.key,
      {
        title: `INMY ${b.name} Login`,
        subtitle: `Special Feature: ${b.specialFeature}`,
        expectedType: b.key,
        redirectTo: `/${b.key}/pos`,
        placeholder: demo.u,
        demoUsername: demo.u,
        demoPassword: demo.p,
        icon: Store,
        badgeBg: cls.badgeBg,
        btnBg: cls.primaryBtn,
        focusBorder: cls.focusBorder,
      },
    ];
  })
);

const PORTAL_CONFIG = {
  ...GENERATED_PORTALS,
  restaurant: {
    title: 'INMY Partner Restaurant Login',
    subtitle: 'Sign in to your Restaurant POS & Inventory Dashboard',
    expectedType: 'restaurant',
    redirectTo: '/partner/pos',
    placeholder: 'e.g. spicegarden',
    demoUsername: 'spicegarden',
    demoPassword: 'Partner@123',
    icon: UtensilsCrossed,
    badgeBg: 'bg-orange-600',
    btnBg: 'bg-orange-600 hover:bg-orange-700',
    focusBorder: 'focus:border-orange-500',
  },
  pharmacy: {
    title: 'INMY Partner Pharmacy Login',
    subtitle: 'Sign in to your Medical Store POS & Inventory Dashboard',
    expectedType: 'medical',
    redirectTo: '/medical/pos',
    placeholder: 'e.g. medicare',
    demoUsername: 'medicare',
    demoPassword: 'Medical@123',
    icon: Pill,
    badgeBg: 'bg-teal-600',
    btnBg: 'bg-teal-600 hover:bg-teal-700',
    focusBorder: 'focus:border-teal-600',
  },
  retail: {
    title: 'INMY Partner Retail Shop Login',
    subtitle: 'Sign in to your Retail Shop POS & Stock Dashboard',
    expectedType: 'retail',
    redirectTo: '/retail/pos',
    placeholder: 'e.g. retailshop',
    demoUsername: 'retailshop',
    demoPassword: 'Retail@123',
    icon: ShoppingBag,
    badgeBg: 'bg-indigo-600',
    btnBg: 'bg-indigo-600 hover:bg-indigo-700',
    focusBorder: 'focus:border-indigo-600',
  },
  grocery: {
    title: 'INMY Partner Groceries Login',
    subtitle: 'Sign in to your Groceries & Produce POS Dashboard',
    expectedType: 'grocery',
    redirectTo: '/grocery/pos',
    placeholder: 'e.g. freshmart',
    demoUsername: 'freshmart',
    demoPassword: 'Grocery@123',
    icon: Apple,
    badgeBg: 'bg-emerald-600',
    btnBg: 'bg-emerald-600 hover:bg-emerald-700',
    focusBorder: 'focus:border-emerald-600',
  },
  bakery: {
    title: 'INMY Partner Bakery & Cafe Login',
    subtitle: 'Sign in to your Bakery & Cafe POS Dashboard',
    expectedType: 'bakery',
    redirectTo: '/bakery/pos',
    placeholder: 'e.g. sweetcrust',
    demoUsername: 'sweetcrust',
    demoPassword: 'Bakery@123',
    icon: Croissant,
    badgeBg: 'bg-amber-600',
    btnBg: 'bg-amber-600 hover:bg-amber-700',
    focusBorder: 'focus:border-amber-600',
  },
  electronics: {
    title: 'INMY Partner Electronics Login',
    subtitle: 'Sign in to your Electronics & Hardware POS Dashboard',
    expectedType: 'electronics',
    redirectTo: '/electronics/pos',
    placeholder: 'e.g. techzone',
    demoUsername: 'techzone',
    demoPassword: 'Tech@123',
    icon: Cpu,
    badgeBg: 'bg-sky-600',
    btnBg: 'bg-sky-600 hover:bg-sky-700',
    focusBorder: 'focus:border-sky-600',
  },
  salon: {
    title: 'INMY Partner Salon & Services Login',
    subtitle: 'Sign in to your Salon & Services Billing Dashboard',
    expectedType: 'salon',
    redirectTo: '/salon/pos',
    placeholder: 'e.g. glowsalon',
    demoUsername: 'glowsalon',
    demoPassword: 'Salon@123',
    icon: Scissors,
    badgeBg: 'bg-pink-600',
    btnBg: 'bg-pink-600 hover:bg-pink-700',
    focusBorder: 'focus:border-pink-600',
  },
  services: {
    title: 'INMY Partner Services Login',
    subtitle: 'Phone Repair, AC/Laptop Service & Custom Service Billing',
    expectedType: 'services',
    redirectTo: '/services/pos',
    placeholder: 'e.g. servicesdemo',
    demoUsername: 'servicesdemo',
    demoPassword: 'Service@123',
    icon: Wrench,
    badgeBg: 'bg-violet-600',
    btnBg: 'bg-violet-600 hover:bg-violet-700',
    focusBorder: 'focus:border-violet-600',
  },
  supermarket: {
    title: 'INMY Partner Supermarket Login',
    subtitle: 'Barcode POS, Aisles, Stock & Supplier Billing',
    expectedType: 'supermarket',
    redirectTo: '/supermarket/pos',
    placeholder: 'Shop username',
    demoUsername: '',
    demoPassword: '',
    icon: ShoppingBag,
    badgeBg: 'bg-emerald-700',
    btnBg: 'bg-emerald-700 hover:bg-emerald-800',
    focusBorder: 'focus:border-emerald-700',
  },
  textile: {
    title: 'INMY Partner Textile & Garments Login',
    subtitle: 'Size/Color Variants, Barcode POS & Exchanges',
    expectedType: 'textile',
    redirectTo: '/textile/pos',
    placeholder: 'Shop username',
    demoUsername: '',
    demoPassword: '',
    icon: ShoppingBag,
    badgeBg: 'bg-rose-600',
    btnBg: 'bg-rose-600 hover:bg-rose-700',
    focusBorder: 'focus:border-rose-600',
  },
  hardware: {
    title: 'INMY Partner Hardware & Electrical Login',
    subtitle: 'Wholesale/Retail Pricing, GST & Inventory',
    expectedType: 'hardware',
    redirectTo: '/hardware/pos',
    placeholder: 'Shop username',
    demoUsername: '',
    demoPassword: '',
    icon: Wrench,
    badgeBg: 'bg-slate-800',
    btnBg: 'bg-slate-800 hover:bg-slate-900',
    focusBorder: 'focus:border-slate-800',
  },
  jewellery: {
    title: 'INMY Partner Jewellery Login',
    subtitle: 'Weight-based Gold/Silver Billing, Purity & Making Charges',
    expectedType: 'jewellery',
    redirectTo: '/jewellery/pos',
    placeholder: 'Shop username',
    demoUsername: '',
    demoPassword: '',
    icon: ShoppingBag,
    badgeBg: 'bg-yellow-600',
    btnBg: 'bg-yellow-600 hover:bg-yellow-700',
    focusBorder: 'focus:border-yellow-600',
  },
  car_service: {
    title: 'INMY Partner Car / Bike Service Login',
    subtitle: 'Vehicle Job Cards, Labour & Spare Parts Billing',
    expectedType: 'car_service',
    redirectTo: '/car_service/pos',
    placeholder: 'Service centre username',
    demoUsername: '',
    demoPassword: '',
    icon: Wrench,
    badgeBg: 'bg-blue-700',
    btnBg: 'bg-blue-700 hover:bg-blue-800',
    focusBorder: 'focus:border-blue-700',
  },
  mobile_repair: {
    title: 'INMY Partner Mobile / PC Repair Login',
    subtitle: 'Repair Job Cards, IMEI, Warranty & Spare Parts',
    expectedType: 'mobile_repair',
    redirectTo: '/mobile_repair/pos',
    placeholder: 'Repair shop username',
    demoUsername: '',
    demoPassword: '',
    icon: Cpu,
    badgeBg: 'bg-cyan-700',
    btnBg: 'bg-cyan-700 hover:bg-cyan-800',
    focusBorder: 'focus:border-cyan-700',
  },
  laundry: {
    title: 'INMY Partner Laundry & Dry Clean Login',
    subtitle: 'Clothes-wise Billing, Pickup & Delivery Tracking',
    expectedType: 'laundry',
    redirectTo: '/laundry/pos',
    placeholder: 'Laundry username',
    demoUsername: '',
    demoPassword: '',
    icon: ShoppingBag,
    badgeBg: 'bg-sky-700',
    btnBg: 'bg-sky-700 hover:bg-sky-800',
    focusBorder: 'focus:border-sky-700',
  },
  gym: {
    title: 'INMY Partner Gym & Fitness Login',
    subtitle: 'Membership Plans, Subscriptions & Trainer Billing',
    expectedType: 'gym',
    redirectTo: '/gym/pos',
    placeholder: 'Gym username',
    demoUsername: '',
    demoPassword: '',
    icon: Wrench,
    badgeBg: 'bg-red-600',
    btnBg: 'bg-red-600 hover:bg-red-700',
    focusBorder: 'focus:border-red-600',
  },
  tuition: {
    title: 'INMY Partner Tuition & Coaching Login',
    subtitle: 'Student Registration, Batches & Monthly Fee Billing',
    expectedType: 'tuition',
    redirectTo: '/tuition/pos',
    placeholder: 'Institute username',
    demoUsername: '',
    demoPassword: '',
    icon: Wrench,
    badgeBg: 'bg-purple-700',
    btnBg: 'bg-purple-700 hover:bg-purple-800',
    focusBorder: 'focus:border-purple-700',
  },
};

export default function PartnerLogin({ portalType = 'restaurant' }) {
  const config = PORTAL_CONFIG[portalType] || PORTAL_CONFIG.restaurant;
  const Icon = config.icon;

  const { loginPartner, loginStaff, logoutPartner } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('partner');
  const [partnerUsername, setPartnerUsername] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setUsername('');
    setPassword('');
    setError('');
  }, [portalType]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const p =
        mode === 'staff'
          ? await loginStaff(partnerUsername, username, password)
          : await loginPartner(username, password);

      const actualType = p?.businessType || 'restaurant';
      if (actualType !== config.expectedType) {
        logoutPartner();
        setError(`This account is registered as "${actualType}". Please sign in from that portal.`);
        return;
      }

      navigate(config.redirectTo);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <div className="mb-5 flex items-center gap-3">
          <div className={`flex h-11 w-11 items-center justify-center rounded-xl text-white ${config.badgeBg}`}>
            <Icon className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">{config.title}</h1>
            <p className="text-xs text-slate-500">{config.subtitle}</p>
          </div>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setMode('partner')}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === 'partner' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Shop Owner
          </button>
          <button
            type="button"
            onClick={() => setMode('staff')}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === 'staff' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Staff Login
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'staff' && (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">Shop / Partner Username</label>
              <input
                type="text"
                required
                value={partnerUsername}
                onChange={(e) => setPartnerUsername(e.target.value)}
                placeholder="Enter shop username"
                className={`w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none ${config.focusBorder}`}
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {mode === 'staff' ? 'Staff Username' : 'Username'}
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
              className={`w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none ${config.focusBorder}`}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className={`w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none ${config.focusBorder}`}
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`w-full rounded-xl py-3 text-sm font-semibold text-white disabled:opacity-60 transition ${config.btnBg}`}
          >
            {submitting ? 'Signing in...' : 'Continue to Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}
