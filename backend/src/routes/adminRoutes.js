const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const mongoose = require('mongoose');
const Admin = require('../models/Admin');
const Partner = require('../models/Partner');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Bill = require('../models/Bill');
const StockTransaction = require('../models/StockTransaction');
const Pharmacy = require('../models/Pharmacy');
const Medicine = require('../models/Medicine');
const MedicineBatch = require('../models/MedicineBatch');
const Sale = require('../models/Sale');
const SaleItem = require('../models/SaleItem');
const Customer = require('../models/Customer');
const Supplier = require('../models/Supplier');
const Purchase = require('../models/Purchase');
const Prescription = require('../models/Prescription');
const Staff = require('../models/Staff');
const InventoryTransaction = require('../models/InventoryTransaction');
const AuditLog = require('../models/AuditLog');
const PlatformSettings = require('../models/PlatformSettings');
const { SubscriptionPackage, ensureDefaultPackages } = require('../models/SubscriptionPackage');
const { computeSubscriptionState } = require('./subscriptionRoutes');
const { requireAdminAuth } = require('../middleware/auth');
const { ALL_BUSINESS_TYPES } = require('../config/businessTypes');
const { getReportRanges, startOfDay, endOfDay } = require('../utils/dateRanges');
const { recordAuditLog } = require('../utils/auditLogger');
const upload = require('../middleware/upload');
const { uploadFileToS3 } = require('../utils/s3Storage');

const router = express.Router();
router.use(requireAdminAuth);

const DEFAULT_RESTAURANT_CATEGORIES = ['Food', 'Beverages', 'Snacks', 'Meals', 'Desserts', 'Others'];

function getDefaultModulesForType(businessType) {
  if (businessType === 'medical') {
    return {
      restaurantBilling: false,
      restaurantInventory: false,
      menuManagement: false,
      medicalPos: true,
      medicineInventory: true,
      batchManagement: true,
      expiryManagement: true,
      crm: true,
      supplierManagement: true,
    };
  }
  return {
    restaurantBilling: true,
    restaurantInventory: true,
    menuManagement: true,
    medicalPos: false,
    medicineInventory: false,
    batchManagement: false,
    expiryManagement: false,
    crm: false,
    supplierManagement: false,
  };
}

// 1. Main Multi-Business Admin Dashboard Overview
router.get('/overview', async (_req, res, next) => {
  try {
    const { todayStart, todayEnd, monthStart } = getReportRanges();
    const chartStart = new Date(todayStart);
    chartStart.setDate(chartStart.getDate() - 13);

    const [
      totalPartners,
      restaurantPartners,
      medicalPartners,
      activePartners,
      inactivePartners,
      suspendedPartners,
      restOverall,
      medOverall,
      restToday,
      medToday,
      restMonthly,
      medMonthly,
      restDaily,
      medDaily,
      recentAudit,
    ] = await Promise.all([
      Partner.countDocuments(),
      Partner.countDocuments({ businessType: 'restaurant' }),
      Partner.countDocuments({ businessType: 'medical' }),
      Partner.countDocuments({ accountStatus: 'active', isActive: true }),
      Partner.countDocuments({ accountStatus: 'inactive' }),
      Partner.countDocuments({ accountStatus: 'suspended' }),
      Bill.aggregate([
        { $group: { _id: null, sales: { $sum: '$totalAmount' }, bills: { $sum: 1 } } },
      ]),
      Sale.aggregate([
        { $group: { _id: null, sales: { $sum: '$totalAmount' }, bills: { $sum: 1 } } },
      ]),
      Bill.aggregate([
        { $match: { createdAt: { $gte: todayStart, $lte: todayEnd } } },
        { $group: { _id: null, sales: { $sum: '$totalAmount' }, bills: { $sum: 1 } } },
      ]),
      Sale.aggregate([
        { $match: { createdAt: { $gte: todayStart, $lte: todayEnd } } },
        { $group: { _id: null, sales: { $sum: '$totalAmount' }, bills: { $sum: 1 } } },
      ]),
      Bill.aggregate([
        { $match: { createdAt: { $gte: monthStart, $lte: todayEnd } } },
        { $group: { _id: null, sales: { $sum: '$totalAmount' }, bills: { $sum: 1 } } },
      ]),
      Sale.aggregate([
        { $match: { createdAt: { $gte: monthStart, $lte: todayEnd } } },
        { $group: { _id: null, sales: { $sum: '$totalAmount' }, bills: { $sum: 1 } } },
      ]),
      Bill.aggregate([
        { $match: { createdAt: { $gte: chartStart, $lte: todayEnd } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            sales: { $sum: '$totalAmount' },
            bills: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Sale.aggregate([
        { $match: { createdAt: { $gte: chartStart, $lte: todayEnd } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            sales: { $sum: '$totalAmount' },
            bills: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      AuditLog.find().sort({ createdAt: -1 }).limit(12).lean(),
    ]);

    const rTotalSales = restOverall[0]?.sales || 0;
    const rTotalBills = restOverall[0]?.bills || 0;
    const mTotalSales = medOverall[0]?.sales || 0;
    const mTotalBills = medOverall[0]?.bills || 0;

    const rTodaySales = restToday[0]?.sales || 0;
    const rTodayBills = restToday[0]?.bills || 0;
    const mTodaySales = medToday[0]?.sales || 0;
    const mTodayBills = medToday[0]?.bills || 0;

    const rMonthSales = restMonthly[0]?.sales || 0;
    const mMonthSales = medMonthly[0]?.sales || 0;

    // Merge 14-day chart
    const chartMap = new Map();
    for (const d of restDaily) {
      chartMap.set(d._id, {
        date: d._id,
        restaurantSales: Number(d.sales.toFixed(2)),
        medicalSales: 0,
        sales: Number(d.sales.toFixed(2)),
        bills: d.bills,
      });
    }
    for (const d of medDaily) {
      const existing = chartMap.get(d._id) || {
        date: d._id,
        restaurantSales: 0,
        medicalSales: 0,
        sales: 0,
        bills: 0,
      };
      existing.medicalSales = Number(d.sales.toFixed(2));
      existing.sales = Number((existing.restaurantSales + existing.medicalSales).toFixed(2));
      existing.bills += d.bills;
      chartMap.set(d._id, existing);
    }

    const dailyChart = Array.from(chartMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    return res.json({
      stats: {
        totalPartners,
        restaurantPartners,
        medicalPartners,
        activePartners,
        inactivePartners,
        suspendedPartners,
        totalBills: rTotalBills + mTotalBills,
        totalSales: Number((rTotalSales + mTotalSales).toFixed(2)),
        todaySales: Number((rTodaySales + mTodaySales).toFixed(2)),
        todayBills: rTodayBills + mTodayBills,
        monthlySales: Number((rMonthSales + mMonthSales).toFixed(2)),
      },
      categoryBreakdown: [
        {
          category: 'Restaurant',
          partners: restaurantPartners,
          bills: rTotalBills,
          sales: Number(rTotalSales.toFixed(2)),
          todaySales: Number(rTodaySales.toFixed(2)),
        },
        {
          category: 'Medical Store',
          partners: medicalPartners,
          bills: mTotalBills,
          sales: Number(mTotalSales.toFixed(2)),
          todaySales: Number(mTodaySales.toFixed(2)),
        },
      ],
      dailyChart,
      recentActivity: recentAudit,
    });
  } catch (err) {
    next(err);
  }
});

// 2. Partner Management (Restaurant + Medical Store)
router.get('/partners', async (req, res, next) => {
  try {
    const { search, status, businessType } = req.query;
    const filter = {};
    if (status === 'active') filter.accountStatus = 'active';
    if (status === 'inactive') filter.accountStatus = 'inactive';
    if (status === 'suspended') filter.accountStatus = 'suspended';
    if (
      businessType &&
      ['restaurant', 'medical', 'retail', 'grocery', 'bakery', 'electronics', 'salon', 'services'].includes(
        String(businessType)
      )
    ) {
      filter.businessType = String(businessType);
    }

    if (search && String(search).trim()) {
      const rx = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { restaurantName: rx },
        { ownerName: rx },
        { username: rx },
        { mobile: rx },
        { email: rx },
        { gstin: rx },
      ];
    }

    const partners = await Partner.find(filter)
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .lean();

    const partnerIds = partners.map((p) => p._id);
    const [restAgg, medAgg] = await Promise.all([
      Bill.aggregate([
        { $match: { partnerId: { $in: partnerIds } } },
        { $group: { _id: '$partnerId', totalBills: { $sum: 1 }, totalSales: { $sum: '$totalAmount' } } },
      ]),
      Sale.aggregate([
        { $match: { partnerId: { $in: partnerIds } } },
        { $group: { _id: '$partnerId', totalBills: { $sum: 1 }, totalSales: { $sum: '$totalAmount' } } },
      ]),
    ]);

    const salesMap = new Map();
    for (const s of [...restAgg, ...medAgg]) {
      salesMap.set(String(s._id), s);
    }

    const enriched = partners.map((p) => {
      const agg = salesMap.get(String(p._id));
      return {
        ...p,
        totalBills: agg?.totalBills || 0,
        totalSales: Number((agg?.totalSales || 0).toFixed(2)),
        subscriptionState: computeSubscriptionState(p),
      };
    });

    return res.json({ partners: enriched });
  } catch (err) {
    next(err);
  }
});

const createPartnerSchema = z.object({
  businessType: z.enum(ALL_BUSINESS_TYPES).default('restaurant'),
  restaurantName: z.string().trim().min(1, 'Business name is required').max(120),
  ownerName: z.string().trim().min(1, 'Owner name is required').max(120),
  mobile: z.string().trim().min(7, 'Valid contact number is required').max(20),
  email: z.string().trim().email('Valid email is required'),
  address: z.string().trim().min(1, 'Business address is required').max(300),
  gstin: z.string().trim().max(30).optional(),
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(40)
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Username can only contain letters, numbers, _, ., -'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  businessToolsPin: z
    .string()
    .trim()
    .regex(/^\d{4}(\d{2})?$/, 'Business Tools PIN must be 4 or 6 digits')
    .optional(),
  accountStatus: z.enum(['active', 'inactive', 'suspended']).default('active'),
  billingMode: z.enum(['package', 'percentage', 'per_bill']).default('package'),
  packageKey: z.string().trim().optional().default('BASIC'),
  packagePaid: z.boolean().optional().default(true),
  commissionPercentage: z.coerce.number().min(0).max(100).optional().default(0.5),
  perBillFee: z.coerce.number().min(0).optional().default(1),
  restaurantDetails: z
    .object({
      fssaiNumber: z.string().trim().optional(),
      foodRegistrationDetails: z.string().trim().optional(),
    })
    .optional(),
  medicalDetails: z
    .object({
      pharmacyLicenseNumber: z.string().trim().optional(),
      registeredPharmacistName: z.string().trim().optional(),
      pharmacistRegistrationNumber: z.string().trim().optional(),
      licenseValidUntil: z.string().optional().nullable(),
      businessRegistrationDetails: z.string().trim().optional(),
    })
    .optional(),
});

router.post('/partners', async (req, res, next) => {
  try {
    const parsed = createPartnerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const username = parsed.data.username.toLowerCase();
    const existing = await Partner.findOne({ username });
    if (existing) {
      return res.status(409).json({ message: 'Username is already taken' });
    }

    const platform = await PlatformSettings.findOne({ key: 'default' }).lean();
    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const initialPin = parsed.data.businessToolsPin || '1234';
    const businessToolsPinHash = await bcrypt.hash(initialPin, 10);
    const businessType = parsed.data.businessType;
    const accountStatus = parsed.data.accountStatus || 'active';

    await ensureDefaultPackages();
    const now = new Date();
    const currentMonth = now.toISOString().slice(0, 7);
    let subscriptionConfig;

    if (parsed.data.billingMode === 'percentage') {
      const pct = Math.min(100, Math.max(0, Number(parsed.data.commissionPercentage ?? 2)));
      subscriptionConfig = {
        billingMode: 'percentage',
        planKey: 'PERCENTAGE',
        planName: `Per-Order Commission (${pct}%)`,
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
        billingMonth: currentMonth,
        paymentRequired: false,
        status: 'ACTIVE',
        currentPeriodStart: now,
        currentPeriodEnd: null,
      };
    } else if (parsed.data.billingMode === 'per_bill') {
      const fee = Math.max(0, Number(parsed.data.perBillFee ?? 1));
      subscriptionConfig = {
        billingMode: 'per_bill',
        planKey: 'PER_BILL',
        planName: `₹${fee} Per Bill`,
        billingCycle: 'per_bill',
        planPrice: 0,
        perBillFee: fee,
        monthlyBillLimit: 0,
        monthlyBillsUsed: 0,
        staffLimit: 0,
        commissionPercentage: 0,
        commissionDue: 0,
        totalCommissionBilled: 0,
        totalCommissionPaid: 0,
        totalPackagePaid: 0,
        billingMonth: currentMonth,
        paymentRequired: false,
        status: 'ACTIVE',
        currentPeriodStart: now,
        currentPeriodEnd: null,
      };
    } else {
      const key = String(parsed.data.packageKey || 'BASIC').toUpperCase();
      const pkg =
        (await SubscriptionPackage.findOne({ key }).lean()) ||
        (await SubscriptionPackage.findOne({ key: 'BASIC' }).lean());
      const isPaid = parsed.data.packagePaid !== false;
      const periodDays = Number(pkg?.durationDays || 30);
      subscriptionConfig = {
        billingMode: 'package',
        planKey: pkg?.key || 'BASIC',
        planName: pkg?.name || 'INMY Business Basic',
        billingCycle: pkg?.billingCycle || 'monthly',
        planPrice: Number(pkg?.price ?? 999),
        perBillFee: Number(pkg?.perBillFee ?? 0),
        monthlyBillLimit: Number(pkg?.monthlyBillLimit ?? 1500),
        monthlyBillsUsed: 0,
        staffLimit: Number(pkg?.staffLimit ?? 2),
        commissionPercentage: 0,
        commissionDue: 0,
        totalCommissionBilled: 0,
        totalCommissionPaid: 0,
        totalPackagePaid: isPaid ? Number(pkg?.price ?? 999) : 0,
        billingMonth: currentMonth,
        paymentRequired: !isPaid,
        status: isPaid ? 'ACTIVE' : 'PAYMENT_REQUIRED',
        currentPeriodStart: isPaid ? now : null,
        currentPeriodEnd: isPaid ? new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000) : null,
        lastPaidAt: isPaid ? now : null,
      };
    }

    const partner = await Partner.create({
      businessType,
      restaurantName: parsed.data.restaurantName,
      ownerName: parsed.data.ownerName,
      mobile: parsed.data.mobile,
      email: parsed.data.email.toLowerCase(),
      address: parsed.data.address,
      gstin: parsed.data.gstin || '',
      username,
      passwordHash,
      businessToolsPinHash,
      accountStatus,
      isActive: accountStatus === 'active',
      createdBy: req.adminId,
      assignedModules: getDefaultModulesForType(businessType),
      subscription: subscriptionConfig,
      restaurantDetails: parsed.data.restaurantDetails || {},
      medicalDetails: {
        ...(parsed.data.medicalDetails || {}),
        licenseValidUntil: parsed.data.medicalDetails?.licenseValidUntil
          ? new Date(parsed.data.medicalDetails.licenseValidUntil)
          : null,
      },
      settings: {
        currencySymbol: platform?.defaultCurrencySymbol || '₹',
        paperWidth: platform?.defaultPaperWidth || '80mm',
        invoicePrefix:
          businessType === 'medical'
            ? 'MED'
            : platform?.defaultInvoicePrefix || 'INMY',
        taxRate: platform?.defaultTaxRate || 0,
        whatsappCountryCode: platform?.defaultWhatsappCountryCode || '91',
      },
    });

    if (businessType === 'medical') {
      await Pharmacy.create({
        partnerId: partner._id,
        pharmacyName: partner.restaurantName,
        ownerName: partner.ownerName,
        mobile: partner.mobile,
        email: partner.email,
        address: partner.address,
        gstin: partner.gstin,
        licenseNumber: partner.medicalDetails?.pharmacyLicenseNumber || '',
        registeredPharmacistName: partner.medicalDetails?.registeredPharmacistName || '',
        pharmacistRegNumber: partner.medicalDetails?.pharmacistRegistrationNumber || '',
        licenseValidUntil: partner.medicalDetails?.licenseValidUntil || null,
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
      actorRole: 'admin',
      actorId: req.adminId,
      actorName: req.admin.name,
      partnerId: partner._id,
      businessType,
      action: 'CREATE_PARTNER',
      entityType: 'Partner',
      entityId: partner._id,
      details: { businessName: partner.restaurantName, username: partner.username, businessType },
    });

    const safePartner = partner.toObject();
    delete safePartner.passwordHash;
    delete safePartner.businessToolsPinHash;
    return res.status(201).json({ partner: safePartner, generatedPin: initialPin });
  } catch (err) {
    next(err);
  }
});

router.get('/partners/:id', async (req, res, next) => {
  try {
    const partner = await Partner.findById(req.params.id).select('-passwordHash').lean();
    if (!partner) return res.status(404).json({ message: 'Partner not found' });

    if (partner.businessType === 'medical') {
      const [medicineCount, billAgg] = await Promise.all([
        Medicine.countDocuments({ partnerId: partner._id }),
        Sale.aggregate([
          { $match: { partnerId: partner._id } },
          { $group: { _id: null, totalBills: { $sum: 1 }, totalSales: { $sum: '$totalAmount' } } },
        ]),
      ]);
      return res.json({
        partner: {
          ...partner,
          productCount: medicineCount,
          totalBills: billAgg[0]?.totalBills || 0,
          totalSales: Number((billAgg[0]?.totalSales || 0).toFixed(2)),
          subscriptionState: computeSubscriptionState(partner),
        },
      });
    }

    const [productCount, billAgg] = await Promise.all([
      Product.countDocuments({ partnerId: partner._id }),
      Bill.aggregate([
        { $match: { partnerId: partner._id } },
        { $group: { _id: null, totalBills: { $sum: 1 }, totalSales: { $sum: '$totalAmount' } } },
      ]),
    ]);

    return res.json({
      partner: {
        ...partner,
        productCount,
        totalBills: billAgg[0]?.totalBills || 0,
        totalSales: Number((billAgg[0]?.totalSales || 0).toFixed(2)),
        subscriptionState: computeSubscriptionState(partner),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.put('/partners/:id', async (req, res, next) => {
  try {
    const schema = z.object({
      restaurantName: z.string().trim().min(1).max(120).optional(),
      ownerName: z.string().trim().min(1).max(120).optional(),
      mobile: z.string().trim().min(7).max(20).optional(),
      email: z.string().trim().email().optional(),
      address: z.string().trim().min(1).max(300).optional(),
      gstin: z.string().trim().max(30).optional(),
      username: z
        .string()
        .trim()
        .min(3)
        .max(40)
        .regex(/^[a-zA-Z0-9_.-]+$/)
        .optional(),
      accountStatus: z.enum(['active', 'inactive', 'suspended']).optional(),
      restaurantDetails: z.any().optional(),
      medicalDetails: z.any().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const partner = await Partner.findById(req.params.id);
    if (!partner) return res.status(404).json({ message: 'Partner not found' });

    if (parsed.data.username && parsed.data.username.toLowerCase() !== partner.username) {
      const taken = await Partner.findOne({ username: parsed.data.username.toLowerCase() });
      if (taken) return res.status(409).json({ message: 'Username is already taken' });
      partner.username = parsed.data.username.toLowerCase();
    }

    if (parsed.data.restaurantName !== undefined) partner.restaurantName = parsed.data.restaurantName;
    if (parsed.data.ownerName !== undefined) partner.ownerName = parsed.data.ownerName;
    if (parsed.data.mobile !== undefined) partner.mobile = parsed.data.mobile;
    if (parsed.data.email !== undefined) partner.email = parsed.data.email.toLowerCase();
    if (parsed.data.address !== undefined) partner.address = parsed.data.address;
    if (parsed.data.gstin !== undefined) partner.gstin = parsed.data.gstin;
    if (parsed.data.accountStatus !== undefined) {
      partner.accountStatus = parsed.data.accountStatus;
      partner.isActive = parsed.data.accountStatus === 'active';
    }
    if (parsed.data.restaurantDetails) {
      partner.restaurantDetails = { ...partner.restaurantDetails, ...parsed.data.restaurantDetails };
    }
    if (parsed.data.medicalDetails) {
      partner.medicalDetails = {
        ...partner.medicalDetails,
        ...parsed.data.medicalDetails,
        licenseValidUntil: parsed.data.medicalDetails.licenseValidUntil
          ? new Date(parsed.data.medicalDetails.licenseValidUntil)
          : partner.medicalDetails?.licenseValidUntil || null,
      };
    }

    await partner.save();

    if (partner.businessType === 'medical') {
      await Pharmacy.updateOne(
        { partnerId: partner._id },
        {
          $set: {
            pharmacyName: partner.restaurantName,
            ownerName: partner.ownerName,
            mobile: partner.mobile,
            email: partner.email,
            address: partner.address,
            gstin: partner.gstin,
            licenseNumber: partner.medicalDetails?.pharmacyLicenseNumber || '',
            registeredPharmacistName: partner.medicalDetails?.registeredPharmacistName || '',
            pharmacistRegNumber: partner.medicalDetails?.pharmacistRegistrationNumber || '',
            licenseValidUntil: partner.medicalDetails?.licenseValidUntil || null,
          },
        }
      );
    }

    await recordAuditLog({
      actorRole: 'admin',
      actorId: req.adminId,
      actorName: req.admin.name,
      partnerId: partner._id,
      businessType: partner.businessType,
      action: 'UPDATE_PARTNER',
      entityType: 'Partner',
      entityId: partner._id,
    });

    const safePartner = partner.toObject();
    delete safePartner.passwordHash;
    return res.json({ partner: safePartner });
  } catch (err) {
    next(err);
  }
});

router.patch('/partners/:id/status', async (req, res, next) => {
  try {
    const partner = await Partner.findById(req.params.id);
    if (!partner) return res.status(404).json({ message: 'Partner not found' });

    if (req.body.accountStatus && ['active', 'inactive', 'suspended'].includes(req.body.accountStatus)) {
      partner.accountStatus = req.body.accountStatus;
      partner.isActive = req.body.accountStatus === 'active';
    } else if (typeof req.body.isActive === 'boolean') {
      partner.isActive = req.body.isActive;
      partner.accountStatus = req.body.isActive ? 'active' : 'inactive';
    } else {
      partner.isActive = !partner.isActive;
      partner.accountStatus = partner.isActive ? 'active' : 'inactive';
    }

    await partner.save();

    await recordAuditLog({
      actorRole: 'admin',
      actorId: req.adminId,
      actorName: req.admin.name,
      partnerId: partner._id,
      businessType: partner.businessType,
      action: `STATUS_${partner.accountStatus.toUpperCase()}`,
      entityType: 'Partner',
      entityId: partner._id,
    });

    const safePartner = partner.toObject();
    delete safePartner.passwordHash;
    return res.json({ partner: safePartner });
  } catch (err) {
    next(err);
  }
});

router.patch('/partners/:id/permissions', async (req, res, next) => {
  try {
    const partner = await Partner.findById(req.params.id);
    if (!partner) return res.status(404).json({ message: 'Partner not found' });

    partner.assignedModules = {
      ...partner.assignedModules.toObject(),
      ...(req.body.assignedModules || {}),
    };
    await partner.save();

    await recordAuditLog({
      actorRole: 'admin',
      actorId: req.adminId,
      actorName: req.admin.name,
      partnerId: partner._id,
      businessType: partner.businessType,
      action: 'UPDATE_PERMISSIONS',
      entityType: 'Partner',
      entityId: partner._id,
      details: partner.assignedModules,
    });

    const safe = partner.toObject();
    delete safe.passwordHash;
    return res.json({ partner: safe });
  } catch (err) {
    next(err);
  }
});

router.patch('/partners/:id/reset-password', async (req, res, next) => {
  try {
    const schema = z.object({
      newPassword: z.string().min(6, 'Password must be at least 6 characters'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const partner = await Partner.findById(req.params.id);
    if (!partner) return res.status(404).json({ message: 'Partner not found' });

    partner.passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
    await partner.save();

    await recordAuditLog({
      actorRole: 'admin',
      actorId: req.adminId,
      actorName: req.admin.name,
      partnerId: partner._id,
      businessType: partner.businessType,
      action: 'RESET_PARTNER_PASSWORD',
      entityType: 'Partner',
      entityId: partner._id,
    });

    return res.json({ message: 'Partner password reset successfully' });
  } catch (err) {
    next(err);
  }
});

router.delete('/partners/:id', async (req, res, next) => {
  try {
    const partner = await Partner.findByIdAndDelete(req.params.id);
    if (!partner) return res.status(404).json({ message: 'Partner not found' });

    await Promise.all([
      Product.deleteMany({ partnerId: partner._id }),
      Category.deleteMany({ partnerId: partner._id }),
      Bill.deleteMany({ partnerId: partner._id }),
      StockTransaction.deleteMany({ partnerId: partner._id }),
      Pharmacy.deleteMany({ partnerId: partner._id }),
      Medicine.deleteMany({ partnerId: partner._id }),
      MedicineBatch.deleteMany({ partnerId: partner._id }),
      InventoryTransaction.deleteMany({ partnerId: partner._id }),
      Supplier.deleteMany({ partnerId: partner._id }),
      Purchase.deleteMany({ partnerId: partner._id }),
      Customer.deleteMany({ partnerId: partner._id }),
      Prescription.deleteMany({ partnerId: partner._id }),
      Sale.deleteMany({ partnerId: partner._id }),
      SaleItem.deleteMany({ partnerId: partner._id }),
      Staff.deleteMany({ partnerId: partner._id }),
    ]);

    await recordAuditLog({
      actorRole: 'admin',
      actorId: req.adminId,
      actorName: req.admin.name,
      partnerId: partner._id,
      businessType: partner.businessType,
      action: 'DELETE_PARTNER',
      entityType: 'Partner',
      entityId: partner._id,
      details: { restaurantName: partner.restaurantName },
    });

    return res.json({ message: 'Partner account and all associated data deleted' });
  } catch (err) {
    next(err);
  }
});

// 3. Partner Account Inspection (Supports both Restaurant & Medical)
router.get('/partners/:id/inventory', async (req, res, next) => {
  try {
    const partner = await Partner.findById(req.params.id).lean();
    if (!partner) return res.status(404).json({ message: 'Partner not found' });

    if (partner.businessType === 'medical') {
      const [medicines, batches] = await Promise.all([
        Medicine.find({ partnerId: partner._id }).sort({ createdAt: -1 }).lean(),
        MedicineBatch.find({ partnerId: partner._id }).lean(),
      ]);
      const stockMap = new Map();
      for (const b of batches) {
        stockMap.set(String(b.medicineId), (stockMap.get(String(b.medicineId)) || 0) + b.availableQuantity);
      }
      const products = medicines.map((m) => ({
        _id: m._id,
        name: m.name,
        category: m.category,
        price: m.sellingPrice,
        stock: stockMap.get(String(m._id)) || 0,
      }));
      return res.json({ products });
    }

    const products = await Product.find({ partnerId: req.params.id }).sort({ createdAt: -1 }).lean();
    return res.json({ products });
  } catch (err) {
    next(err);
  }
});

router.get('/partners/:id/menu', async (req, res, next) => {
  try {
    const partner = await Partner.findById(req.params.id).lean();
    if (!partner) return res.status(404).json({ message: 'Partner not found' });

    if (partner.businessType === 'medical') {
      const medicines = await Medicine.find({ partnerId: partner._id }).sort({ category: 1, name: 1 }).lean();
      return res.json({
        categories: [],
        products: medicines.map((m) => ({
          _id: m._id,
          name: m.name,
          category: m.category,
          price: m.sellingPrice,
          isAvailable: m.status === 'active',
        })),
      });
    }

    const [categories, products] = await Promise.all([
      Category.find({ partnerId: req.params.id }).sort({ sortOrder: 1, name: 1 }).lean(),
      Product.find({ partnerId: req.params.id }).sort({ category: 1, name: 1 }).lean(),
    ]);
    return res.json({ categories, products });
  } catch (err) {
    next(err);
  }
});

router.get('/partners/:id/bills', async (req, res, next) => {
  try {
    const partner = await Partner.findById(req.params.id).lean();
    if (!partner) return res.status(404).json({ message: 'Partner not found' });

    const { search, from, to } = req.query;
    const filter = { partnerId: new mongoose.Types.ObjectId(req.params.id) };

    if (search && String(search).trim()) {
      const rx = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ invoiceNumber: rx }, { customerMobile: rx }];
    }
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = startOfDay(new Date(String(from)));
      if (to) filter.createdAt.$lte = endOfDay(new Date(String(to)));
    }

    const Model = partner.businessType === 'medical' ? Sale : Bill;
    const bills = await Model.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    return res.json({ bills });
  } catch (err) {
    next(err);
  }
});

router.get('/partners/:id/reports', async (req, res, next) => {
  try {
    const partner = await Partner.findById(req.params.id).lean();
    if (!partner) return res.status(404).json({ message: 'Partner not found' });

    const partnerId = partner._id;
    const Model = partner.businessType === 'medical' ? Sale : Bill;
    const { todayStart, todayEnd, yesterdayStart, yesterdayEnd, weekStart, monthStart } =
      getReportRanges();

    const aggregateRange = async (start, end) => {
      const match = { partnerId, createdAt: { $gte: start } };
      if (end) match.createdAt.$lte = end;
      const r = await Model.aggregate([
        { $match: match },
        { $group: { _id: null, sales: { $sum: '$totalAmount' }, bills: { $sum: 1 } } },
      ]);
      return {
        sales: Number((r[0]?.sales || 0).toFixed(2)),
        bills: r[0]?.bills || 0,
      };
    };

    const [today, yesterday, weekly, monthly, overall] = await Promise.all([
      aggregateRange(todayStart, todayEnd),
      aggregateRange(yesterdayStart, yesterdayEnd),
      aggregateRange(weekStart, todayEnd),
      aggregateRange(monthStart, todayEnd),
      Model.aggregate([
        { $match: { partnerId } },
        { $group: { _id: null, sales: { $sum: '$totalAmount' }, bills: { $sum: 1 } } },
      ]),
    ]);

    return res.json({
      summary: {
        todaySales: today.sales,
        todayBills: today.bills,
        yesterdaySales: yesterday.sales,
        yesterdayBills: yesterday.bills,
        weeklySales: weekly.sales,
        weeklyBills: weekly.bills,
        monthlySales: monthly.sales,
        monthlyBills: monthly.bills,
        totalSales: Number((overall[0]?.sales || 0).toFixed(2)),
        totalBills: overall[0]?.bills || 0,
      },
      bestSellingProducts: [],
    });
  } catch (err) {
    next(err);
  }
});

// 4. Dedicated Medical Partner Monitoring
router.get('/monitoring/medical', async (_req, res, next) => {
  try {
    const now = new Date();
    const in30Days = new Date(now);
    in30Days.setDate(in30Days.getDate() + 30);

    const [
      medicalPartners,
      activePharmacies,
      totalMedicines,
      batches,
      salesAgg,
      partners,
    ] = await Promise.all([
      Partner.countDocuments({ businessType: 'medical' }),
      Partner.countDocuments({ businessType: 'medical', accountStatus: 'active' }),
      Medicine.countDocuments(),
      MedicineBatch.find({ availableQuantity: { $gt: 0 } }).lean(),
      Sale.aggregate([
        { $group: { _id: null, totalBills: { $sum: 1 }, totalSales: { $sum: '$totalAmount' } } },
      ]),
      Partner.find({ businessType: 'medical' }).select('-passwordHash').sort({ createdAt: -1 }).lean(),
    ]);

    let expiredCount = 0;
    let nearExpiryCount = 0;
    for (const b of batches) {
      const exp = new Date(b.expiryDate);
      if (exp <= now) expiredCount++;
      else if (exp <= in30Days) nearExpiryCount++;
    }

    // Low stock medicines count
    const medList = await Medicine.find().lean();
    const stockByMed = new Map();
    for (const b of batches) {
      if (new Date(b.expiryDate) > now && !b.isBlocked) {
        stockByMed.set(String(b.medicineId), (stockByMed.get(String(b.medicineId)) || 0) + b.availableQuantity);
      }
    }
    let lowStockAlerts = 0;
    for (const m of medList) {
      if ((stockByMed.get(String(m._id)) || 0) <= (m.reorderLevel || 0)) {
        lowStockAlerts++;
      }
    }

    return res.json({
      stats: {
        totalMedicalPartners: medicalPartners,
        activePharmacies,
        totalMedicineProducts: totalMedicines,
        lowStockAlerts,
        expiredMedicineAlerts: expiredCount,
        nearExpiryMedicineAlerts: nearExpiryCount,
        totalPharmacyBills: salesAgg[0]?.totalBills || 0,
        pharmacySalesTotal: Number((salesAgg[0]?.totalSales || 0).toFixed(2)),
      },
      partners,
    });
  } catch (err) {
    next(err);
  }
});

// 5. Dedicated Restaurant Partner Monitoring
router.get('/monitoring/restaurant', async (_req, res, next) => {
  try {
    const [
      totalRestaurants,
      activeRestaurants,
      totalMenuProducts,
      billsAgg,
      partners,
    ] = await Promise.all([
      Partner.countDocuments({ businessType: 'restaurant' }),
      Partner.countDocuments({ businessType: 'restaurant', accountStatus: 'active' }),
      Product.countDocuments(),
      Bill.aggregate([
        { $group: { _id: null, totalBills: { $sum: 1 }, totalSales: { $sum: '$totalAmount' } } },
      ]),
      Partner.find({ businessType: 'restaurant' }).select('-passwordHash').sort({ createdAt: -1 }).lean(),
    ]);

    return res.json({
      stats: {
        totalRestaurants,
        activeRestaurants,
        totalMenuProducts,
        totalRestaurantBills: billsAgg[0]?.totalBills || 0,
        restaurantSalesTotal: Number((billsAgg[0]?.totalSales || 0).toFixed(2)),
      },
      partners,
    });
  } catch (err) {
    next(err);
  }
});

// 6. Platform-wide Reports Management
router.get('/reports', async (_req, res, next) => {
  try {
    const { todayStart, todayEnd, weekStart, monthStart } = getReportRanges();

    const aggBoth = async (start, end) => {
      const match = { createdAt: { $gte: start } };
      if (end) match.createdAt.$lte = end;
      const [r, m] = await Promise.all([
        Bill.aggregate([{ $match: match }, { $group: { _id: null, sales: { $sum: '$totalAmount' }, bills: { $sum: 1 } } }]),
        Sale.aggregate([{ $match: match }, { $group: { _id: null, sales: { $sum: '$totalAmount' }, bills: { $sum: 1 } } }]),
      ]);
      return {
        sales: Number(((r[0]?.sales || 0) + (m[0]?.sales || 0)).toFixed(2)),
        bills: (r[0]?.bills || 0) + (m[0]?.bills || 0),
        restaurantSales: Number((r[0]?.sales || 0).toFixed(2)),
        medicalSales: Number((m[0]?.sales || 0).toFixed(2)),
      };
    };

    const [daily, weekly, monthly, restOverall, medOverall, restByPartner, medByPartner] =
      await Promise.all([
        aggBoth(todayStart, todayEnd),
        aggBoth(weekStart, todayEnd),
        aggBoth(monthStart, todayEnd),
        Bill.aggregate([{ $group: { _id: null, sales: { $sum: '$totalAmount' }, bills: { $sum: 1 } } }]),
        Sale.aggregate([{ $group: { _id: null, sales: { $sum: '$totalAmount' }, bills: { $sum: 1 } } }]),
        Bill.aggregate([
          { $group: { _id: '$partnerId', totalSales: { $sum: '$totalAmount' }, totalBills: { $sum: 1 } } },
          { $lookup: { from: 'partners', localField: '_id', foreignField: '_id', as: 'partner' } },
          { $unwind: { path: '$partner', preserveNullAndEmptyArrays: true } },
          {
            $project: {
              partnerId: '$_id',
              businessType: { $literal: 'restaurant' },
              restaurantName: { $ifNull: ['$partner.restaurantName', 'Deleted Partner'] },
              ownerName: { $ifNull: ['$partner.ownerName', '-'] },
              isActive: { $ifNull: ['$partner.isActive', false] },
              totalSales: 1,
              totalBills: 1,
            },
          },
        ]),
        Sale.aggregate([
          { $group: { _id: '$partnerId', totalSales: { $sum: '$totalAmount' }, totalBills: { $sum: 1 } } },
          { $lookup: { from: 'partners', localField: '_id', foreignField: '_id', as: 'partner' } },
          { $unwind: { path: '$partner', preserveNullAndEmptyArrays: true } },
          {
            $project: {
              partnerId: '$_id',
              businessType: { $literal: 'medical' },
              restaurantName: { $ifNull: ['$partner.restaurantName', 'Deleted Partner'] },
              ownerName: { $ifNull: ['$partner.ownerName', '-'] },
              isActive: { $ifNull: ['$partner.isActive', false] },
              totalSales: 1,
              totalBills: 1,
            },
          },
        ]),
      ]);

    const partnerWiseSales = [...restByPartner, ...medByPartner]
      .map((p) => ({ ...p, totalSales: Number(p.totalSales.toFixed(2)) }))
      .sort((a, b) => b.totalSales - a.totalSales);

    return res.json({
      summary: {
        dailySales: daily.sales,
        dailyBills: daily.bills,
        weeklySales: weekly.sales,
        weeklyBills: weekly.bills,
        monthlySales: monthly.sales,
        monthlyBills: monthly.bills,
        totalSales: Number(((restOverall[0]?.sales || 0) + (medOverall[0]?.sales || 0)).toFixed(2)),
        totalBills: (restOverall[0]?.bills || 0) + (medOverall[0]?.bills || 0),
        restaurantTotalSales: Number((restOverall[0]?.sales || 0).toFixed(2)),
        restaurantTotalBills: restOverall[0]?.bills || 0,
        medicalTotalSales: Number((medOverall[0]?.sales || 0).toFixed(2)),
        medicalTotalBills: medOverall[0]?.bills || 0,
      },
      partnerWiseSales,
    });
  } catch (err) {
    next(err);
  }
});

// 7. Audit Logs
router.get('/audit-logs', async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 100, 300);
    const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(limit).lean();
    return res.json({ logs });
  } catch (err) {
    next(err);
  }
});

// 8. Admin & Platform Settings
router.get('/settings', async (req, res, next) => {
  try {
    let platform = await PlatformSettings.findOne({ key: 'default' }).lean();
    if (!platform) {
      platform = (await PlatformSettings.create({ key: 'default' })).toObject();
    }
    const hasRazorpaySecret = Boolean(platform.razorpayKeySecret);
    const safePlatform = { ...platform, razorpayKeySecret: '', hasRazorpaySecret };
    return res.json({ admin: req.admin, platform: safePlatform });
  } catch (err) {
    next(err);
  }
});

router.put('/settings/profile', async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(1).max(100),
      username: z.string().trim().min(3).max(40),
      email: z.string().trim().email(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const admin = await Admin.findById(req.adminId);
    if (!admin) return res.status(404).json({ message: 'Admin not found' });

    admin.name = parsed.data.name;
    admin.username = parsed.data.username.toLowerCase();
    admin.email = parsed.data.email.toLowerCase();
    await admin.save();

    const safe = admin.toObject();
    delete safe.passwordHash;
    return res.json({ admin: safe });
  } catch (err) {
    next(err);
  }
});

router.post('/settings/photo', upload.single('photo'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please select a photo file' });
    }
    const photoUrl = await uploadFileToS3(req.file, 'admin-photos');
    const admin = await Admin.findByIdAndUpdate(
      req.adminId,
      { $set: { photoUrl } },
      { new: true }
    ).select('-passwordHash');
    return res.json({ admin });
  } catch (err) {
    next(err);
  }
});

router.put('/settings/password', async (req, res, next) => {
  try {
    const schema = z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(6, 'New password must be at least 6 characters'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const admin = await Admin.findById(req.adminId);
    if (!admin) return res.status(404).json({ message: 'Admin not found' });

    const ok = await bcrypt.compare(parsed.data.currentPassword, admin.passwordHash);
    if (!ok) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    admin.passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
    await admin.save();
    return res.json({ message: 'Password updated successfully' });
  } catch (err) {
    next(err);
  }
});

router.put('/settings/platform', async (req, res, next) => {
  try {
    const schema = z.object({
      platformName: z.string().trim().min(1).max(120).optional(),
      supportEmail: z.string().trim().email().optional(),
      supportPhone: z.string().trim().min(5).max(30).optional(),
      defaultCurrencySymbol: z.string().trim().min(1).max(5).optional(),
      defaultPaperWidth: z.enum(['58mm', '80mm', 'A4']).optional(),
      defaultInvoicePrefix: z.string().trim().min(1).max(6).optional(),
      defaultTaxRate: z.coerce.number().min(0).max(50).optional(),
      defaultWhatsappCountryCode: z.string().trim().min(1).max(5).optional(),
      razorpayEnabled: z.boolean().optional(),
      razorpayKeyId: z.string().trim().max(120).optional(),
      razorpayKeySecret: z.string().trim().max(120).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const updateData = { ...parsed.data };
    if (!updateData.razorpayKeySecret) {
      delete updateData.razorpayKeySecret;
    }

    const platform = await PlatformSettings.findOneAndUpdate(
      { key: 'default' },
      { $set: updateData },
      { new: true, upsert: true }
    ).lean();

    const safePlatform = {
      ...platform,
      razorpayKeySecret: '',
      hasRazorpaySecret: Boolean(platform.razorpayKeySecret),
    };

    return res.json({ platform: safePlatform });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
