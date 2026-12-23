const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const InmyManager = require('../models/InmyManager');
const InmyStaff = require('../models/InmyStaff');
const StaffTask = require('../models/StaffTask');
const PlatformNotification = require('../models/PlatformNotification');
const AttendanceLog = require('../models/AttendanceLog');
const Partner = require('../models/Partner');
const Category = require('../models/Category');
const Pharmacy = require('../models/Pharmacy');
const Bill = require('../models/Bill');
const Sale = require('../models/Sale');
const PlatformSettings = require('../models/PlatformSettings');
const { SubscriptionPackage, ensureDefaultPackages } = require('../models/SubscriptionPackage');
const { ALL_BUSINESS_TYPES, getDefaultModulesForType, DEFAULT_RESTAURANT_CATEGORIES } = require('../config/businessTypes');
const { requireAdminAuth, requireInmyManagerAuth } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { uploadFileToS3 } = require('../utils/s3Storage');
const { computeSubscriptionState } = require('./subscriptionRoutes');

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

function computeManagerFinancials(manager, staffList, shops, platform) {
  const infraCostPerShop = getTotalInfraCostPerShop(platform);
  const managerPct = Number(manager.commissionPercentage ?? 10);
  const staffMap = new Map(staffList.map((s) => [String(s._id), s]));

  let totalGross = 0;
  let totalInfra = 0;
  let totalNet = 0;
  let totalStaffCommission = 0;
  let totalManagerCommission = 0;

  const storeBreakdown = shops.map((s) => {
    const sub = s.subscription || {};
    const mode = sub.billingMode || 'package';
    const regFee = sub.registrationFeePaid ? Number(sub.registrationFee || 1000) : 0;
    const pkgPaid =
      Number(sub.totalPackagePaid || 0) ||
      (mode === 'package' && sub.status === 'ACTIVE' ? Number(sub.planPrice || 0) : 0);
    const commPaid = Number(sub.totalCommissionPaid || 0);
    const grossIncome = Number((regFee + pkgPaid + commPaid).toFixed(2));
    const infraDeducted = Number(infraCostPerShop.toFixed(2));
    const netIncome = Number(Math.max(0, grossIncome - infraDeducted).toFixed(2));

    const st = staffMap.get(String(s.createdByInmyStaffId));
    const staffPct = Number(st?.commissionPercentage ?? 10);
    const staffShare = Number(((netIncome * staffPct) / 100).toFixed(2));
    const managerShare = Number(((netIncome * managerPct) / 100).toFixed(2));

    totalGross += grossIncome;
    totalInfra += infraDeducted;
    totalNet += netIncome;
    totalStaffCommission += staffShare;
    totalManagerCommission += managerShare;

    return {
      partnerId: s._id,
      shopName: s.restaurantName,
      ownerName: s.ownerName,
      mobile: s.mobile,
      businessType: s.businessType,
      staffId: s.createdByInmyStaffId,
      staffName: st?.name || 'Direct',
      staffMobile: st?.mobile || '',
      registrationFee: regFee,
      grossIncome,
      infraDeducted,
      netIncome,
      staffShare,
      managerShare,
    };
  });

  const totalPaidOut = Number(manager.totalPaidOut || 0);
  const pendingPayout = Number(Math.max(0, totalManagerCommission - totalPaidOut).toFixed(2));

  return {
    staffCount: staffList.length,
    storesCount: shops.length,
    grossIncome: Number(totalGross.toFixed(2)),
    infraCostPerShop: Number(infraCostPerShop.toFixed(2)),
    infraCosts: platform?.infraCosts || {},
    totalInfraCost: Number(totalInfra.toFixed(2)),
    netIncome: Number(totalNet.toFixed(2)),
    totalStaffCommission: Number(totalStaffCommission.toFixed(2)),
    managerCommissionPercentage: managerPct,
    totalManagerEarned: Number(totalManagerCommission.toFixed(2)),
    totalPaidOut: Number(totalPaidOut.toFixed(2)),
    pendingPayout,
    storeBreakdown,
  };
}

// ======================== ADMIN: INMY MANAGER MANAGEMENT ========================

router.get('/admin/list', requireAdminAuth, async (_req, res, next) => {
  try {
    const [managers, allStaff, allShops, platform] = await Promise.all([
      InmyManager.find().select('-passwordHash').sort({ createdAt: -1 }).lean(),
      InmyStaff.find().select('-passwordHash').lean(),
      Partner.find({ createdByInmyStaffId: { $ne: null } })
        .select('restaurantName ownerName mobile businessType subscription createdByInmyStaffId')
        .lean(),
      PlatformSettings.findOne({ key: 'default' }).lean(),
    ]);

    const enriched = managers.map((mgr) => {
      const myStaff = allStaff.filter(
        (s) => !s.managerId || String(s.managerId) === String(mgr._id)
      );
      const myStaffIds = new Set(myStaff.map((s) => String(s._id)));
      const myShops = allShops.filter((sh) => myStaffIds.has(String(sh.createdByInmyStaffId)));
      return {
        ...mgr,
        financials: computeManagerFinancials(mgr, myStaff, myShops, platform),
      };
    });

    return res.json({ managers: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/admin', requireAdminAuth, upload.single('photo'), async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const roleTitle = String(req.body.roleTitle || 'INMY Manager').trim();
    const mobile = String(req.body.mobile || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const username = String(req.body.username || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const commissionPercentage = Math.min(100, Math.max(0, Number(req.body.commissionPercentage ?? 10)));

    if (!name || !mobile || !username || password.length < 4) {
      return res.status(400).json({ message: 'Name, mobile, username, and password (min 4 chars) are required.' });
    }

    const exists = await InmyManager.findOne({ username });
    if (exists) return res.status(409).json({ message: 'Manager username already exists.' });

    let permissions = {
      manageStaff: true,
      createStaff: true,
      manageStores: true,
      viewFullFinancials: true,
      viewServerCosts: true,
      handleSupportEscalations: true,
      payStaffCommission: true,
    };
    if (req.body.permissions) {
      try {
        const p = typeof req.body.permissions === 'string' ? JSON.parse(req.body.permissions) : req.body.permissions;
        permissions = {
          manageStaff: p.manageStaff !== false,
          createStaff: p.createStaff !== false,
          manageStores: p.manageStores !== false,
          viewFullFinancials: p.viewFullFinancials !== false,
          viewServerCosts: p.viewServerCosts !== false,
          handleSupportEscalations: p.handleSupportEscalations !== false,
          payStaffCommission: p.payStaffCommission !== false,
        };
      } catch {
        // default
      }
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const photoUrl = req.file ? await uploadFileToS3(req.file, 'inmy-managers') : '';

    const manager = await InmyManager.create({
      name,
      roleTitle,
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

    const out = manager.toObject();
    delete out.passwordHash;
    return res.status(201).json({ manager: out });
  } catch (err) {
    next(err);
  }
});

router.put('/admin/:id', requireAdminAuth, upload.single('photo'), async (req, res, next) => {
  try {
    const manager = await InmyManager.findById(req.params.id);
    if (!manager) return res.status(404).json({ message: 'INMY Manager not found' });

    if (req.body.name !== undefined) manager.name = String(req.body.name).trim();
    if (req.body.roleTitle !== undefined) manager.roleTitle = String(req.body.roleTitle).trim();
    if (req.body.mobile !== undefined) manager.mobile = String(req.body.mobile).trim();
    if (req.body.email !== undefined) manager.email = String(req.body.email).trim().toLowerCase();
    if (req.body.commissionPercentage !== undefined) {
      manager.commissionPercentage = Math.min(100, Math.max(0, Number(req.body.commissionPercentage)));
    }
    if (req.body.isActive !== undefined) {
      manager.isActive = req.body.isActive === true || req.body.isActive === 'true';
    }
    if (req.body.password && String(req.body.password).length >= 4) {
      manager.passwordHash = await bcrypt.hash(String(req.body.password), 10);
    }
    if (req.file) {
      manager.photoUrl = await uploadFileToS3(req.file, 'inmy-managers');
    }
    if (req.body.permissions) {
      try {
        const p = typeof req.body.permissions === 'string' ? JSON.parse(req.body.permissions) : req.body.permissions;
        manager.permissions = {
          manageStaff: Boolean(p.manageStaff),
          createStaff: Boolean(p.createStaff),
          manageStores: Boolean(p.manageStores),
          viewFullFinancials: Boolean(p.viewFullFinancials),
          viewServerCosts: Boolean(p.viewServerCosts),
          handleSupportEscalations: Boolean(p.handleSupportEscalations),
          payStaffCommission: Boolean(p.payStaffCommission),
        };
      } catch {
        // ignore
      }
    }

    await manager.save();
    const out = manager.toObject();
    delete out.passwordHash;
    return res.json({ manager: out });
  } catch (err) {
    next(err);
  }
});

router.delete('/admin/:id', requireAdminAuth, async (req, res, next) => {
  try {
    await InmyManager.findByIdAndDelete(req.params.id);
    return res.json({ message: 'INMY Manager deleted' });
  } catch (err) {
    next(err);
  }
});

router.post('/admin/:id/payout', requireAdminAuth, async (req, res, next) => {
  try {
    const manager = await InmyManager.findById(req.params.id);
    if (!manager) return res.status(404).json({ message: 'INMY Manager not found' });
    const amount = Number(req.body.amount || 0);
    if (amount <= 0) return res.status(400).json({ message: 'Payout amount must be > 0' });
    manager.totalPaidOut = Number(manager.totalPaidOut || 0) + amount;
    await manager.save();
    return res.json({ totalPaidOut: manager.totalPaidOut });
  } catch (err) {
    next(err);
  }
});

// ======================== INMY MANAGER PORTAL ROUTES ========================

router.get('/dashboard', requireInmyManagerAuth, async (req, res, next) => {
  try {
    const [allStaff, platform] = await Promise.all([
      InmyStaff.find({
        $or: [{ managerId: req.inmyManagerId }, { managerId: null }],
      })
        .select('-passwordHash')
        .sort({ createdAt: -1 })
        .lean(),
      PlatformSettings.findOne({ key: 'default' }).lean(),
    ]);

    const staffIds = allStaff.map((s) => s._id);
    const shops = await Partner.find({ createdByInmyStaffId: { $in: staffIds } })
      .select('restaurantName ownerName mobile businessType subscription createdByInmyStaffId supportIssues accountStatus isActive')
      .lean();

    const financials = computeManagerFinancials(req.inmyManager, allStaff, shops, platform);
    const openIssuesCount = shops.reduce(
      (sum, s) => sum + (s.supportIssues || []).filter((i) => i.status === 'OPEN').length,
      0
    );

    return res.json({
      manager: req.inmyManager,
      openIssuesCount,
      financials,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/staff', requireInmyManagerAuth, async (req, res, next) => {
  try {
    const [staffList, platform] = await Promise.all([
      InmyStaff.find({
        $or: [{ managerId: req.inmyManagerId }, { managerId: null }],
      })
        .select('-passwordHash')
        .sort({ createdAt: -1 })
        .lean(),
      PlatformSettings.findOne({ key: 'default' }).lean(),
    ]);

    const staffIds = staffList.map((s) => s._id);
    const shops = await Partner.find({ createdByInmyStaffId: { $in: staffIds } })
      .select('restaurantName ownerName mobile businessType subscription createdByInmyStaffId supportIssues accountStatus isActive')
      .lean();

    const infraPerShop = getTotalInfraCostPerShop(platform);
    const enriched = staffList.map((st) => {
      const myShops = shops.filter((sh) => String(sh.createdByInmyStaffId) === String(st._id));
      let gross = 0;
      let net = 0;
      myShops.forEach((sh) => {
        const sub = sh.subscription || {};
        const reg = sub.registrationFeePaid ? Number(sub.registrationFee || 1000) : 0;
        const pkg = Number(sub.totalPackagePaid || 0) || (sub.billingMode === 'package' && sub.status === 'ACTIVE' ? Number(sub.planPrice || 0) : 0);
        const comm = Number(sub.totalCommissionPaid || 0);
        const g = reg + pkg + comm;
        gross += g;
        net += Math.max(0, g - infraPerShop);
      });
      const earned = Number(((net * Number(st.commissionPercentage ?? 10)) / 100).toFixed(2));
      const isPresent24h =
        st.lastLoginAt && Date.now() - new Date(st.lastLoginAt).getTime() <= 24 * 60 * 60 * 1000;
      return {
        ...st,
        shopsCount: myShops.length,
        grossIncome: Number(gross.toFixed(2)),
        netIncome: Number(net.toFixed(2)),
        commissionEarned: earned,
        attendanceStatus: isPresent24h ? 'PRESENT' : 'ABSENT',
        shops: myShops,
      };
    });

    const todayKey = new Date().toISOString().slice(0, 10);
    const managerAtt = await AttendanceLog.findOne({
      personRole: 'inmy_manager',
      personId: req.inmyManagerId,
      date: todayKey,
    }).lean();

    return res.json({
      staff: enriched,
      managerAttendance: managerAtt ? 'PRESENT' : 'ABSENT',
    });
  } catch (err) {
    next(err);
  }
});

router.post('/staff', requireInmyManagerAuth, upload.single('photo'), async (req, res, next) => {
  try {
    if (!req.inmyManager.permissions?.createStaff) {
      return res.status(403).json({ message: 'Permission denied: Create Staff access required.' });
    }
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
      managerId: req.inmyManagerId,
      isActive: true,
    });
    const out = staff.toObject();
    delete out.passwordHash;
    return res.status(201).json({ staff: out });
  } catch (err) {
    next(err);
  }
});

router.get('/stores', requireInmyManagerAuth, async (req, res, next) => {
  try {
    const staffList = await InmyStaff.find({
      $or: [{ managerId: req.inmyManagerId }, { managerId: null }],
    })
      .select('name mobile photoUrl commissionPercentage')
      .lean();
    const staffMap = new Map(staffList.map((s) => [String(s._id), s]));
    const filter = { createdByInmyStaffId: { $in: staffList.map((s) => s._id) } };
    if (req.query.staffId) {
      filter.createdByInmyStaffId = req.query.staffId;
    }

    const stores = await Partner.find(filter)
      .select('-passwordHash -businessToolsPinHash')
      .sort({ createdAt: -1 })
      .lean();

    const storeIds = stores.map((s) => s._id);
    const [billAgg, saleAgg] = await Promise.all([
      Bill.aggregate([
        { $match: { partnerId: { $in: storeIds } } },
        { $group: { _id: '$partnerId', totalBills: { $sum: 1 }, totalSales: { $sum: '$totalAmount' } } },
      ]),
      Sale.aggregate([
        { $match: { partnerId: { $in: storeIds } } },
        { $group: { _id: '$partnerId', totalBills: { $sum: 1 }, totalSales: { $sum: '$totalAmount' } } },
      ]),
    ]);
    const billMap = new Map(billAgg.map((b) => [String(b._id), b]));
    const saleMap = new Map(saleAgg.map((s) => [String(s._id), s]));

    const enriched = stores.map((st) => {
      const agg = st.businessType === 'medical' ? saleMap.get(String(st._id)) : billMap.get(String(st._id));
      const staffObj = staffMap.get(String(st.createdByInmyStaffId));
      return {
        ...st,
        totalBills: agg?.totalBills || 0,
        totalSales: Number((agg?.totalSales || 0).toFixed(2)),
        subscriptionState: computeSubscriptionState(st),
        responsibleStaff: staffObj || null,
      };
    });

    return res.json({ stores: enriched, staffList });
  } catch (err) {
    next(err);
  }
});

router.patch('/stores/:id/issues/:issueId/resolve', requireInmyManagerAuth, async (req, res, next) => {
  try {
    const partner = await Partner.findById(req.params.id);
    if (!partner) return res.status(404).json({ message: 'Store not found' });
    const issue = partner.supportIssues.id(req.params.issueId);
    if (!issue) return res.status(404).json({ message: 'Issue not found' });
    issue.status = 'RESOLVED';
    issue.resolvedAt = new Date();
    issue.resolvedByStaffName = `${req.inmyManager.name} (Manager)`;
    await partner.save();
    return res.json({ message: 'Issue resolved by Manager' });
  } catch (err) {
    next(err);
  }
});

router.put('/profile', requireInmyManagerAuth, upload.single('photo'), async (req, res, next) => {
  try {
    const manager = await InmyManager.findById(req.inmyManagerId);
    if (!manager) return res.status(404).json({ message: 'Manager not found' });

    if (req.body.name !== undefined) manager.name = String(req.body.name).trim();
    if (req.body.mobile !== undefined) manager.mobile = String(req.body.mobile).trim();
    if (req.body.email !== undefined) manager.email = String(req.body.email).trim().toLowerCase();
    if (req.body.password && String(req.body.password).length >= 4) {
      manager.passwordHash = await bcrypt.hash(String(req.body.password), 10);
    }
    if (req.file) {
      manager.photoUrl = await uploadFileToS3(req.file, 'inmy-managers');
    }

    await manager.save();
    const out = manager.toObject();
    delete out.passwordHash;
    return res.json({ inmyManager: out });
  } catch (err) {
    next(err);
  }
});

// Manager: Create a new Partner / Store directly
router.post('/stores', requireInmyManagerAuth, async (req, res, next) => {
  try {
    if (!req.inmyManager.permissions?.manageStores) {
      return res.status(403).json({ message: 'Permission denied: Manage Stores access required.' });
    }

    const schema = z.object({
      businessType: z.enum(ALL_BUSINESS_TYPES).default('restaurant'),
      restaurantName: z.string().trim().min(1, 'Business name is required'),
      ownerName: z.string().trim().min(1, 'Owner name is required'),
      mobile: z.string().trim().min(7, 'Valid mobile is required'),
      email: z.string().trim().email('Valid email is required'),
      address: z.string().trim().min(1, 'Address is required'),
      gstin: z.string().trim().optional().default(''),
      username: z.string().trim().min(3).max(40).regex(/^[a-zA-Z0-9_.-]+$/),
      password: z.string().min(6, 'Password must be at least 6 characters'),
      billingMode: z.enum(['package', 'percentage', 'per_bill']).default('package'),
      packageKey: z.string().trim().optional().default('BASIC'),
      commissionPercentage: z.coerce.number().min(0).max(100).optional().default(0.5),
      perBillFee: z.coerce.number().min(0).optional().default(1),
      assignedStaffId: z.string().optional().nullable(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });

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
    const freeTrialEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const receiptNumber = `REG-${Date.now().toString().slice(-6)}`;

    let staffId = d.assignedStaffId || null;
    if (!staffId) {
      const firstStaff = await InmyStaff.findOne({
        $or: [{ managerId: req.inmyManagerId }, { managerId: null }],
      }).select('_id').lean();
      if (firstStaff) staffId = firstStaff._id;
    }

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
        commissionPercentage: pct,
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
        staffLimit: Number(pkg?.staffLimit ?? 2),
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
      createdByInmyStaffId: staffId,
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

    const out = partner.toObject();
    delete out.passwordHash;
    delete out.businessToolsPinHash;
    return res.status(201).json({ partner: out });
  } catch (err) {
    next(err);
  }
});

// Manager: Update / Manage Store
router.put('/stores/:id', requireInmyManagerAuth, async (req, res, next) => {
  try {
    if (!req.inmyManager.permissions?.manageStores) {
      return res.status(403).json({ message: 'Permission denied.' });
    }
    const partner = await Partner.findById(req.params.id);
    if (!partner) return res.status(404).json({ message: 'Store not found' });

    const { restaurantName, ownerName, mobile, accountStatus, newPassword, billingMode, packageKey, commissionPercentage, perBillFee } = req.body;
    if (restaurantName !== undefined) partner.restaurantName = String(restaurantName).trim();
    if (ownerName !== undefined) partner.ownerName = String(ownerName).trim();
    if (mobile !== undefined) partner.mobile = String(mobile).trim();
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
    return res.json({ message: 'Store updated by Manager' });
  } catch (err) {
    next(err);
  }
});

// Manager: Task Assignment to INMY Staff
router.get('/tasks', requireInmyManagerAuth, async (req, res, next) => {
  try {
    const tasks = await StaffTask.find({ assignedByManagerId: req.inmyManagerId })
      .populate('assignedToStaffId', 'name mobile username photoUrl')
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ tasks });
  } catch (err) {
    next(err);
  }
});

router.post('/tasks', requireInmyManagerAuth, async (req, res, next) => {
  try {
    const { title, description, assignedToStaffId, priority, dueDate } = req.body;
    if (!title || !assignedToStaffId) {
      return res.status(400).json({ message: 'Task title and target INMY Staff are required.' });
    }
    const task = await StaffTask.create({
      title: String(title).trim(),
      description: String(description || '').trim(),
      assignedToStaffId,
      assignedByManagerId: req.inmyManagerId,
      priority: ['LOW', 'MEDIUM', 'HIGH'].includes(priority) ? priority : 'MEDIUM',
      dueDate: dueDate ? new Date(dueDate) : null,
      status: 'PENDING',
    });
    const populated = await StaffTask.findById(task._id)
      .populate('assignedToStaffId', 'name mobile username photoUrl')
      .lean();
    return res.status(201).json({ task: populated });
  } catch (err) {
    next(err);
  }
});

router.delete('/tasks/:id', requireInmyManagerAuth, async (req, res, next) => {
  try {
    await StaffTask.findOneAndDelete({ _id: req.params.id, assignedByManagerId: req.inmyManagerId });
    return res.json({ message: 'Task deleted' });
  } catch (err) {
    next(err);
  }
});

// Manager: Send Notifications to Staff or Stores (All, Specific, or By Business Category)
router.get('/notifications', requireInmyManagerAuth, async (req, res, next) => {
  try {
    const notifications = await PlatformNotification.find({ createdByManagerId: req.inmyManagerId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return res.json({ notifications });
  } catch (err) {
    next(err);
  }
});

router.post('/notifications', requireInmyManagerAuth, async (req, res, next) => {
  try {
    const { title, message, targetType, targetStaffId, targetBusinessCategory, targetPartnerId } = req.body;
    if (!title || !message || !targetType) {
      return res.status(400).json({ message: 'Title, message, and target type are required.' });
    }
    const notification = await PlatformNotification.create({
      title: String(title).trim(),
      message: String(message).trim(),
      createdByManagerId: req.inmyManagerId,
      createdByName: req.inmyManager.name,
      targetType,
      targetStaffId: targetStaffId || null,
      targetBusinessCategory: targetBusinessCategory || '',
      targetPartnerId: targetPartnerId || null,
    });
    return res.status(201).json({ notification });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
