const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const InmyStaff = require('../models/InmyStaff');
const InmyManager = require('../models/InmyManager');
const StaffTask = require('../models/StaffTask');
const PlatformNotification = require('../models/PlatformNotification');
const InmyStaffPayout = require('../models/InmyStaffPayout');
const Partner = require('../models/Partner');
const Category = require('../models/Category');
const Pharmacy = require('../models/Pharmacy');
const PlatformSettings = require('../models/PlatformSettings');
const { SubscriptionPackage, ensureDefaultPackages } = require('../models/SubscriptionPackage');
const { computeSubscriptionState } = require('./subscriptionRoutes');
const { requireAdminAuth, requireInmyStaffAuth } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { uploadFileToS3 } = require('../utils/s3Storage');
const { ALL_BUSINESS_TYPES, getDefaultModulesForType, DEFAULT_RESTAURANT_CATEGORIES } = require('../config/businessTypes');
const { recordAuditLog } = require('../utils/auditLogger');

const router = express.Router();

function getTotalInfraCostPerShop(platform) {
  const ic = platform?.infraCosts || {};
  return (
    Number(ic.databaseCost || 0) +
    Number(ic.serverCost || 0) +
    Number(ic.adminServerCost || 0) +
    Number(ic.backendCost || 0) +
    Number(ic.hostingCost || 0)
  );
}

function computeStaffEarnings(staff, shops, infraCostPerShop) {
  const pct = Number(staff.commissionPercentage ?? 10);
  let totalGross = 0;
  let totalInfra = 0;
  let totalNet = 0;
  let totalCommission = 0;
  let packageShopsCount = 0;
  let percentageShopsCount = 0;

  const shopBreakdown = shops.map((s) => {
    const sub = s.subscription || {};
    const mode = sub.billingMode || 'package';
    if (mode === 'percentage') percentageShopsCount += 1;
    else packageShopsCount += 1;

    // Platform income from this shop: ₹1000 registration fee + package payments + percentage commission paid
    const regFee = sub.registrationFeePaid ? Number(sub.registrationFee || 1000) : 0;
    const pkgPaid =
      Number(sub.totalPackagePaid || 0) ||
      (mode === 'package' && sub.status === 'ACTIVE' ? Number(sub.planPrice || 0) : 0);
    const commPaid = Number(sub.totalCommissionPaid || 0);
    const grossIncome = Number((regFee + pkgPaid + commPaid).toFixed(2));
    const infraDeducted = Number(infraCostPerShop.toFixed(2));
    const netIncome = Number(Math.max(0, grossIncome - infraDeducted).toFixed(2));
    const staffShare = Number(((netIncome * pct) / 100).toFixed(2));

    totalGross += grossIncome;
    totalInfra += infraDeducted;
    totalNet += netIncome;
    totalCommission += staffShare;

    return {
      partnerId: s._id,
      shopName: s.restaurantName,
      ownerName: s.ownerName,
      businessType: s.businessType,
      billingMode: mode,
      planName: sub.planName || '',
      grossIncome,
      infraDeducted,
      netIncome,
      staffShare,
    };
  });

  const totalPaidOut = Number(staff.totalPaidOut || 0);
  const pendingPayout = Number(Math.max(0, totalCommission - totalPaidOut).toFixed(2));

  return {
    registeredShopsCount: shops.length,
    packageShopsCount,
    percentageShopsCount,
    grossIncome: Number(totalGross.toFixed(2)),
    infraCostPerShop: Number(infraCostPerShop.toFixed(2)),
    totalInfraCost: Number(totalInfra.toFixed(2)),
    netIncome: Number(totalNet.toFixed(2)),
    commissionPercentage: pct,
    totalEarned: Number(totalCommission.toFixed(2)),
    totalPaidOut: Number(totalPaidOut.toFixed(2)),
    pendingPayout,
    shopBreakdown,
  };
}

// ======================== ADMIN: INMY STAFF MANAGEMENT ========================

router.get('/admin/list', requireAdminAuth, async (_req, res, next) => {
  try {
    const [staffList, platform, payouts] = await Promise.all([
      InmyStaff.find().select('-passwordHash').sort({ createdAt: -1 }).lean(),
      PlatformSettings.findOne({ key: 'default' }).lean(),
      InmyStaffPayout.find().sort({ paidAt: -1 }).limit(100).lean(),
    ]);

    const infraCostPerShop = getTotalInfraCostPerShop(platform);
    const staffIds = staffList.map((s) => s._id);
    const shops = await Partner.find({ createdByInmyStaffId: { $in: staffIds } })
      .select('restaurantName ownerName businessType subscription createdByInmyStaffId')
      .lean();

    const shopsByStaff = new Map();
    for (const shop of shops) {
      const key = String(shop.createdByInmyStaffId);
      if (!shopsByStaff.has(key)) shopsByStaff.set(key, []);
      shopsByStaff.get(key).push(shop);
    }

    const enriched = staffList.map((st) => {
      const myShops = shopsByStaff.get(String(st._id)) || [];
      const isPresent24h =
        st.lastLoginAt && Date.now() - new Date(st.lastLoginAt).getTime() <= 24 * 60 * 60 * 1000;
      return {
        ...st,
        attendanceStatus: isPresent24h ? 'PRESENT' : 'ABSENT',
        earnings: computeStaffEarnings(st, myShops, infraCostPerShop),
      };
    });

    return res.json({
      staff: enriched,
      infraCosts: platform?.infraCosts || {
        databaseCost: 0,
        serverCost: 0,
        adminServerCost: 0,
        backendCost: 0,
        hostingCost: 0,
      },
      infraCostPerShop,
      payouts,
    });
  } catch (err) {
    next(err);
  }
});

router.put('/admin/infra-costs', requireAdminAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      databaseCost: z.coerce.number().min(0).default(0),
      serverCost: z.coerce.number().min(0).default(0),
      adminServerCost: z.coerce.number().min(0).default(0),
      backendCost: z.coerce.number().min(0).default(0),
      hostingCost: z.coerce.number().min(0).default(0),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });

    const platform = await PlatformSettings.findOneAndUpdate(
      { key: 'default' },
      { $set: { infraCosts: parsed.data } },
      { new: true, upsert: true }
    ).lean();

    return res.json({
      infraCosts: platform.infraCosts,
      infraCostPerShop: getTotalInfraCostPerShop(platform),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/admin', requireAdminAuth, upload.single('photo'), async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const mobile = String(req.body.mobile || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const username = String(req.body.username || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const commissionPercentage = Math.min(100, Math.max(0, Number(req.body.commissionPercentage ?? 10)));

    if (!name || !mobile || !username || password.length < 4) {
      return res.status(400).json({ message: 'Name, mobile, username, and password (min 4 chars) are required.' });
    }

    const exists = await InmyStaff.findOne({ username });
    if (exists) return res.status(409).json({ message: 'Username already exists.' });

    let permissions = { createPartner: true, managePartner: true, viewEarnings: true };
    if (req.body.permissions) {
      try {
        const p = typeof req.body.permissions === 'string' ? JSON.parse(req.body.permissions) : req.body.permissions;
        permissions = {
          createPartner: p.createPartner !== false,
          managePartner: p.managePartner !== false,
          viewEarnings: p.viewEarnings !== false,
        };
      } catch {
        // use defaults
      }
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const photoUrl = req.file ? await uploadFileToS3(req.file, 'inmy-staff') : '';

    const staff = await InmyStaff.create({
      name,
      mobile,
      email,
      photoUrl,
      username,
      passwordHash,
      commissionPercentage,
      permissions,
      isActive: true,
      createdBy: req.adminId,
    });

    const out = staff.toObject();
    delete out.passwordHash;
    return res.status(201).json({ staff: out });
  } catch (err) {
    next(err);
  }
});

router.put('/admin/:id', requireAdminAuth, upload.single('photo'), async (req, res, next) => {
  try {
    const staff = await InmyStaff.findById(req.params.id);
    if (!staff) return res.status(404).json({ message: 'INMY Staff not found' });

    if (req.body.name !== undefined) staff.name = String(req.body.name).trim();
    if (req.body.mobile !== undefined) staff.mobile = String(req.body.mobile).trim();
    if (req.body.email !== undefined) staff.email = String(req.body.email).trim().toLowerCase();
    if (req.body.commissionPercentage !== undefined) {
      staff.commissionPercentage = Math.min(100, Math.max(0, Number(req.body.commissionPercentage)));
    }
    if (req.body.isActive !== undefined) {
      staff.isActive = req.body.isActive === true || req.body.isActive === 'true';
    }
    if (req.body.password && String(req.body.password).length >= 4) {
      staff.passwordHash = await bcrypt.hash(String(req.body.password), 10);
    }
    if (req.file) {
      staff.photoUrl = await uploadFileToS3(req.file, 'inmy-staff');
    }
    if (req.body.permissions) {
      try {
        const p = typeof req.body.permissions === 'string' ? JSON.parse(req.body.permissions) : req.body.permissions;
        staff.permissions = {
          createPartner: Boolean(p.createPartner),
          managePartner: Boolean(p.managePartner),
          viewEarnings: Boolean(p.viewEarnings),
        };
      } catch {
        // ignore
      }
    }

    await staff.save();
    const out = staff.toObject();
    delete out.passwordHash;
    return res.json({ staff: out });
  } catch (err) {
    next(err);
  }
});

router.delete('/admin/:id', requireAdminAuth, async (req, res, next) => {
  try {
    await InmyStaff.findByIdAndDelete(req.params.id);
    return res.json({ message: 'INMY Staff deleted' });
  } catch (err) {
    next(err);
  }
});

router.post('/admin/:id/payout', requireAdminAuth, async (req, res, next) => {
  try {
    const staff = await InmyStaff.findById(req.params.id);
    if (!staff) return res.status(404).json({ message: 'INMY Staff not found' });

    const [platform, shops] = await Promise.all([
      PlatformSettings.findOne({ key: 'default' }).lean(),
      Partner.find({ createdByInmyStaffId: staff._id })
        .select('restaurantName ownerName businessType subscription')
        .lean(),
    ]);
    const earnings = computeStaffEarnings(staff, shops, getTotalInfraCostPerShop(platform));
    const amount = Number(req.body.amount ?? earnings.pendingPayout);
    if (amount <= 0) {
      return res.status(400).json({ message: 'Payout amount must be greater than 0.' });
    }

    const month = String(req.body.month || new Date().toISOString().slice(0, 7));
    const payout = await InmyStaffPayout.create({
      staffId: staff._id,
      month,
      grossIncome: earnings.grossIncome,
      infraCostDeducted: earnings.totalInfraCost,
      netIncome: earnings.netIncome,
      commissionPercentage: earnings.commissionPercentage,
      commissionAmount: amount,
      note: String(req.body.note || '').trim(),
      paidBy: req.adminId,
    });

    staff.totalPaidOut = Number(staff.totalPaidOut || 0) + amount;
    await staff.save();

    return res.status(201).json({ payout, totalPaidOut: staff.totalPaidOut });
  } catch (err) {
    next(err);
  }
});

// ======================== INMY STAFF PORTAL ROUTES ========================

// Sanitize partner object so INMY Staff NEVER sees shop sales, revenue, or bills
function sanitizePartnerForInmyStaff(p) {
  const subState = computeSubscriptionState(p);
  return {
    _id: p._id,
    businessType: p.businessType,
    restaurantName: p.restaurantName,
    ownerName: p.ownerName,
    mobile: p.mobile,
    email: p.email,
    address: p.address,
    gstin: p.gstin,
    username: p.username,
    accountStatus: p.accountStatus,
    isActive: p.isActive,
    createdAt: p.createdAt,
    supportIssues: p.supportIssues || [],
    billingInfo: {
      billingMode: subState.billingMode,
      planKey: subState.planKey,
      planName: subState.planName,
      planPrice: subState.planPrice,
      perBillFee: subState.perBillFee,
      commissionPercentage: subState.commissionPercentage,
      commissionDue: subState.commissionDue,
      status: subState.status,
      isBlocked: subState.isBlocked,
      daysLeft: subState.daysLeft,
      currentPeriodEnd: subState.currentPeriodEnd,
      registrationFee: Number(p.subscription?.registrationFee || 1000),
      registrationFeePaid: Boolean(p.subscription?.registrationFeePaid),
      registrationReceiptNumber: p.subscription?.registrationReceiptNumber || `REG-${String(p._id).slice(-6).toUpperCase()}`,
      registeredAt: p.subscription?.registeredAt || p.createdAt,
    },
  };
}

router.get('/dashboard', requireInmyStaffAuth, async (req, res, next) => {
  try {
    const [shops, platform, payouts, manager] = await Promise.all([
      Partner.find({ createdByInmyStaffId: req.inmyStaffId })
        .select('restaurantName ownerName businessType subscription createdAt supportIssues')
        .lean(),
      PlatformSettings.findOne({ key: 'default' }).lean(),
      InmyStaffPayout.find({ staffId: req.inmyStaffId }).sort({ paidAt: -1 }).lean(),
      req.inmyStaff.managerId
        ? InmyManager.findById(req.inmyStaff.managerId).select('name mobile roleTitle photoUrl').lean()
        : InmyManager.findOne({ isActive: true }).select('name mobile roleTitle photoUrl').lean(),
    ]);

    const earnings = req.inmyStaff.permissions?.viewEarnings
      ? computeStaffEarnings(req.inmyStaff, shops, getTotalInfraCostPerShop(platform))
      : null;

    const openIssuesCount = shops.reduce(
      (sum, s) => sum + (s.supportIssues || []).filter((i) => i.status === 'OPEN').length,
      0
    );

    return res.json({
      staff: req.inmyStaff,
      managerContact: manager || null,
      registeredShopsCount: shops.length,
      openIssuesCount,
      infraCosts: platform?.infraCosts || {
        databaseCost: 0,
        serverCost: 0,
        adminServerCost: 0,
        backendCost: 0,
        hostingCost: 0,
      },
      earnings,
      payouts,
    });
  } catch (err) {
    next(err);
  }
});

// INMY Staff: Edit own profile & photo
router.put('/profile', requireInmyStaffAuth, upload.single('photo'), async (req, res, next) => {
  try {
    const staff = await InmyStaff.findById(req.inmyStaffId);
    if (!staff) return res.status(404).json({ message: 'Staff not found' });

    if (req.body.name !== undefined) staff.name = String(req.body.name).trim();
    if (req.body.mobile !== undefined) staff.mobile = String(req.body.mobile).trim();
    if (req.body.email !== undefined) staff.email = String(req.body.email).trim().toLowerCase();
    if (req.body.password && String(req.body.password).length >= 4) {
      staff.passwordHash = await bcrypt.hash(String(req.body.password), 10);
    }
    if (req.file) {
      staff.photoUrl = await uploadFileToS3(req.file, 'inmy-staff');
    }

    await staff.save();
    const out = staff.toObject();
    delete out.passwordHash;
    return res.json({ inmyStaff: out });
  } catch (err) {
    next(err);
  }
});

// List ONLY partners created by this INMY Staff (without sales/bill data)
router.get('/partners', requireInmyStaffAuth, async (req, res, next) => {
  try {
    const partners = await Partner.find({ createdByInmyStaffId: req.inmyStaffId })
      .select('-passwordHash -businessToolsPinHash')
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ partners: partners.map(sanitizePartnerForInmyStaff) });
  } catch (err) {
    next(err);
  }
});

// Create a new partner under this INMY Staff
router.post('/partners', requireInmyStaffAuth, async (req, res, next) => {
  try {
    if (!req.inmyStaff.permissions?.createPartner) {
      return res.status(403).json({ message: 'Permission denied: Create Partner access required.' });
    }

    const schema = z.object({
      businessType: z.enum(ALL_BUSINESS_TYPES).default('restaurant'),
      restaurantName: z.string().trim().min(1, 'Business name is required'),
      ownerName: z.string().trim().min(1, 'Owner name is required'),
      mobile: z.string().trim().min(7, 'Valid mobile is required'),
      email: z.string().trim().email('Valid email is required'),
      address: z.string().trim().min(1, 'Address is required'),
      gstin: z.string().trim().optional().default(''),
      username: z
        .string()
        .trim()
        .min(3)
        .max(40)
        .regex(/^[a-zA-Z0-9_.-]+$/),
      password: z.string().min(6, 'Password must be at least 6 characters'),
      billingMode: z.enum(['package', 'percentage', 'per_bill']).default('package'),
      packageKey: z.string().trim().optional().default('BASIC'),
      packagePaid: z.boolean().optional().default(true),
      commissionPercentage: z.coerce.number().min(0).max(100).optional().default(0.5),
      perBillFee: z.coerce.number().min(0).optional().default(1),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const d = parsed.data;
    const username = d.username.toLowerCase();
    const existing = await Partner.findOne({ username });
    if (existing) return res.status(409).json({ message: 'Username is already taken' });

    await ensureDefaultPackages();
    const platform = await PlatformSettings.findOne({ key: 'default' }).lean();
    const passwordHash = await bcrypt.hash(d.password, 10);
    const businessToolsPinHash = await bcrypt.hash('1234', 10);
    const now = new Date();
    const currentMonth = now.toISOString().slice(0, 7);

    const receiptNumber = `REG-${Date.now().toString().slice(-6)}`;
    const freeTrialEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    let subscriptionConfig;
    if (d.billingMode === 'percentage') {
      const pct = Math.min(100, Math.max(0, Number(d.commissionPercentage ?? 2)));
      subscriptionConfig = {
        billingMode: 'percentage',
        planKey: 'PERCENTAGE',
        planName: `Per-Order (${pct}%) • ₹1,000 Reg + 1 Month Free`,
        billingCycle: 'percentage',
        planPrice: 0,
        perBillFee: 0,
        monthlyBillLimit: 0,
        monthlyBillsUsed: 0,
        staffLimit: 0,
        commissionPercentage: pct,
        commissionDue: 0,
        totalCommissionBilled: 0,
        totalCommissionPaid: 0,
        totalPackagePaid: 0,
        registrationFee: 1000,
        registrationFeePaid: true,
        registrationReceiptNumber: receiptNumber,
        registeredAt: now,
        billingMonth: currentMonth,
        paymentRequired: false,
        status: 'ACTIVE',
        trialEndsAt: freeTrialEnd,
        currentPeriodStart: now,
        currentPeriodEnd: freeTrialEnd,
      };
    } else if (d.billingMode === 'per_bill') {
      const fee = Math.max(0, Number(d.perBillFee ?? 1));
      subscriptionConfig = {
        billingMode: 'per_bill',
        planKey: 'PER_BILL',
        planName: `₹${fee} Per Bill • ₹1,000 Reg + 1 Month Free`,
        billingCycle: 'per_bill',
        planPrice: 0,
        perBillFee: fee,
        commissionPercentage: 0,
        commissionDue: 0,
        totalCommissionBilled: 0,
        totalCommissionPaid: 0,
        totalPackagePaid: 0,
        registrationFee: 1000,
        registrationFeePaid: true,
        registrationReceiptNumber: receiptNumber,
        registeredAt: now,
        billingMonth: currentMonth,
        paymentRequired: false,
        status: 'ACTIVE',
        trialEndsAt: freeTrialEnd,
        currentPeriodStart: now,
        currentPeriodEnd: freeTrialEnd,
      };
    } else {
      const key = String(d.packageKey || 'BASIC').toUpperCase();
      const pkg =
        (await SubscriptionPackage.findOne({ key }).lean()) ||
        (await SubscriptionPackage.findOne({ key: 'BASIC' }).lean());
      subscriptionConfig = {
        billingMode: 'package',
        planKey: pkg?.key || 'BASIC',
        planName: `${pkg?.name || 'INMY Business Basic'} (1 Month Free)`,
        billingCycle: pkg?.billingCycle || 'monthly',
        planPrice: Number(pkg?.price ?? 999),
        perBillFee: 0,
        monthlyBillLimit: Number(pkg?.monthlyBillLimit ?? 1500),
        monthlyBillsUsed: 0,
        staffLimit: Number(pkg?.staffLimit ?? 2),
        commissionPercentage: 0,
        commissionDue: 0,
        totalCommissionBilled: 0,
        totalCommissionPaid: 0,
        totalPackagePaid: 0,
        registrationFee: 1000,
        registrationFeePaid: true,
        registrationReceiptNumber: receiptNumber,
        registeredAt: now,
        billingMonth: currentMonth,
        paymentRequired: false,
        status: 'TRIAL',
        trialEndsAt: freeTrialEnd,
        currentPeriodStart: now,
        currentPeriodEnd: freeTrialEnd,
        lastPaidAt: now,
      };
    }

    const partner = await Partner.create({
      businessType: d.businessType,
      restaurantName: d.restaurantName,
      ownerName: d.ownerName,
      mobile: d.mobile,
      email: d.email.toLowerCase(),
      address: d.address,
      gstin: d.gstin || '',
      username,
      passwordHash,
      businessToolsPinHash,
      accountStatus: 'active',
      isActive: true,
      createdByInmyStaffId: req.inmyStaffId,
      assignedModules: getDefaultModulesForType(d.businessType),
      subscription: subscriptionConfig,
      settings: {
        currencySymbol: platform?.defaultCurrencySymbol || '₹',
        paperWidth: platform?.defaultPaperWidth || '80mm',
        invoicePrefix: d.businessType === 'medical' ? 'MED' : platform?.defaultInvoicePrefix || 'INMY',
        taxRate: platform?.defaultTaxRate || 0,
        whatsappCountryCode: platform?.defaultWhatsappCountryCode || '91',
      },
    });

    if (d.businessType === 'medical') {
      await Pharmacy.create({
        partnerId: partner._id,
        pharmacyName: partner.restaurantName,
        ownerName: partner.ownerName,
        mobile: partner.mobile,
        email: partner.email,
        address: partner.address,
        gstin: partner.gstin,
      });
    } else {
      await Category.insertMany(
        DEFAULT_RESTAURANT_CATEGORIES.map((name, idx) => ({
          partnerId: partner._id,
          name,
          sortOrder: idx,
          isActive: true,
        }))
      );
    }

    await recordAuditLog({
      actorRole: 'inmy_staff',
      actorId: req.inmyStaffId,
      actorName: req.inmyStaff.name,
      partnerId: partner._id,
      businessType: d.businessType,
      action: 'INMY_STAFF_CREATE_PARTNER',
      entityType: 'Partner',
      entityId: partner._id,
      details: { businessName: partner.restaurantName, billingMode: d.billingMode },
    });

    return res.status(201).json({ partner: sanitizePartnerForInmyStaff(partner.toObject()) });
  } catch (err) {
    next(err);
  }
});

// Manage & solve issues ONLY for partners registered by this INMY Staff
router.put('/partners/:id', requireInmyStaffAuth, async (req, res, next) => {
  try {
    if (!req.inmyStaff.permissions?.managePartner) {
      return res.status(403).json({ message: 'Permission denied: Manage Partner access required.' });
    }

    const partner = await Partner.findOne({
      _id: req.params.id,
      createdByInmyStaffId: req.inmyStaffId,
    });
    if (!partner) {
      return res.status(404).json({ message: 'Partner not found in your registered shops.' });
    }

    const { restaurantName, ownerName, mobile, email, address, gstin, accountStatus, newPassword, billingMode, packageKey, commissionPercentage, perBillFee } = req.body;
    if (restaurantName !== undefined) partner.restaurantName = String(restaurantName).trim();
    if (ownerName !== undefined) partner.ownerName = String(ownerName).trim();
    if (mobile !== undefined) partner.mobile = String(mobile).trim();
    if (email !== undefined) partner.email = String(email).trim().toLowerCase();
    if (address !== undefined) partner.address = String(address).trim();
    if (gstin !== undefined) partner.gstin = String(gstin).trim();
    if (accountStatus && ['active', 'inactive', 'suspended'].includes(accountStatus)) {
      partner.accountStatus = accountStatus;
      partner.isActive = accountStatus === 'active';
    }
    if (newPassword && String(newPassword).length >= 6) {
      partner.passwordHash = await bcrypt.hash(String(newPassword), 10);
    }
    if (billingMode && ['package', 'percentage', 'per_bill'].includes(billingMode)) {
      await ensureDefaultPackages();
      const prevSub = partner.subscription?.toObject?.() || partner.subscription || {};
      const now = new Date();
      const currentMonth = now.toISOString().slice(0, 7);
      if (billingMode === 'percentage') {
        const pct = Math.min(100, Math.max(0, Number(commissionPercentage ?? 0.5)));
        partner.subscription = {
          ...prevSub,
          billingMode: 'percentage',
          planKey: 'PERCENTAGE',
          planName: `Per-Order Commission (${pct}%)`,
          billingCycle: 'percentage',
          planPrice: 0,
          perBillFee: 0,
          commissionPercentage: pct,
          billingMonth: prevSub.billingMonth || currentMonth,
          paymentRequired: false,
          status: 'ACTIVE',
        };
      } else if (billingMode === 'per_bill') {
        const fee = Math.max(0, Number(perBillFee ?? 1));
        partner.subscription = {
          ...prevSub,
          billingMode: 'per_bill',
          planKey: 'PER_BILL',
          planName: `₹${fee} Per Bill`,
          billingCycle: 'per_bill',
          planPrice: 0,
          perBillFee: fee,
          commissionPercentage: 0,
          billingMonth: prevSub.billingMonth || currentMonth,
          paymentRequired: false,
          status: 'ACTIVE',
        };
      } else {
        const pkg =
          (await SubscriptionPackage.findOne({ key: String(packageKey || 'BASIC').toUpperCase() }).lean()) ||
          (await SubscriptionPackage.findOne({ key: 'BASIC' }).lean());
        const periodDays = Number(pkg?.durationDays || 30);
        partner.subscription = {
          ...prevSub,
          billingMode: 'package',
          planKey: pkg?.key || 'BASIC',
          planName: pkg?.name || 'INMY Business Basic',
          billingCycle: pkg?.billingCycle || 'monthly',
          planPrice: Number(pkg?.price ?? 999),
          perBillFee: 0,
          monthlyBillLimit: Number(pkg?.monthlyBillLimit ?? 1500),
          staffLimit: Number(pkg?.staffLimit ?? 2),
          paymentRequired: false,
          status: 'ACTIVE',
          currentPeriodStart: now,
          currentPeriodEnd: new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000),
        };
      }
    }

    await partner.save();
    return res.json({ partner: sanitizePartnerForInmyStaff(partner.toObject()) });
  } catch (err) {
    next(err);
  }
});

// Log a support issue for one of their shops
router.post('/partners/:id/issues', requireInmyStaffAuth, async (req, res, next) => {
  try {
    if (!req.inmyStaff.permissions?.managePartner) {
      return res.status(403).json({ message: 'Permission denied: Manage Partner access required.' });
    }
    const partner = await Partner.findOne({
      _id: req.params.id,
      createdByInmyStaffId: req.inmyStaffId,
    });
    if (!partner) return res.status(404).json({ message: 'Partner not found in your shops.' });

    const title = String(req.body.title || '').trim();
    const description = String(req.body.description || '').trim();
    if (!title) return res.status(400).json({ message: 'Issue title is required' });

    partner.supportIssues.unshift({ title, description, status: 'OPEN', reportedAt: new Date() });
    await partner.save();
    return res.status(201).json({ partner: sanitizePartnerForInmyStaff(partner.toObject()) });
  } catch (err) {
    next(err);
  }
});

// Resolve a support issue
router.patch('/partners/:id/issues/:issueId/resolve', requireInmyStaffAuth, async (req, res, next) => {
  try {
    if (!req.inmyStaff.permissions?.managePartner) {
      return res.status(403).json({ message: 'Permission denied.' });
    }
    const partner = await Partner.findOne({
      _id: req.params.id,
      createdByInmyStaffId: req.inmyStaffId,
    });
    if (!partner) return res.status(404).json({ message: 'Partner not found in your shops.' });

    const issue = partner.supportIssues.id(req.params.issueId);
    if (!issue) return res.status(404).json({ message: 'Issue not found' });

    issue.status = 'RESOLVED';
    issue.resolvedAt = new Date();
    issue.resolvedByStaffName = req.inmyStaff.name;
    await partner.save();

    return res.json({ partner: sanitizePartnerForInmyStaff(partner.toObject()) });
  } catch (err) {
    next(err);
  }
});

// INMY Staff: View tasks assigned by Manager & update status
router.get('/tasks', requireInmyStaffAuth, async (req, res, next) => {
  try {
    const tasks = await StaffTask.find({ assignedToStaffId: req.inmyStaffId })
      .populate('assignedByManagerId', 'name mobile')
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ tasks });
  } catch (err) {
    next(err);
  }
});

router.patch('/tasks/:id/status', requireInmyStaffAuth, async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['PENDING', 'IN_PROGRESS', 'COMPLETED'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    const task = await StaffTask.findOneAndUpdate(
      { _id: req.params.id, assignedToStaffId: req.inmyStaffId },
      { $set: { status, completedAt: status === 'COMPLETED' ? new Date() : null } },
      { new: true }
    );
    if (!task) return res.status(404).json({ message: 'Task not found' });
    return res.json({ task });
  } catch (err) {
    next(err);
  }
});

// INMY Staff: View notifications targeted to All Staff or this Staff
router.get('/notifications', requireInmyStaffAuth, async (req, res, next) => {
  try {
    const notifications = await PlatformNotification.find({
      $or: [
        { targetType: 'ALL_STAFF' },
        { targetType: 'SPECIFIC_STAFF', targetStaffId: req.inmyStaffId },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return res.json({ notifications });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
