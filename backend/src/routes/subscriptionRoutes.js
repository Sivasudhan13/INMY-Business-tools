const express = require('express');
const crypto = require('crypto');
const multer = require('multer');
const { z } = require('zod');
const Partner = require('../models/Partner');
const PlatformSettings = require('../models/PlatformSettings');
const { SubscriptionPackage, ensureDefaultPackages } = require('../models/SubscriptionPackage');
const { requireAdminAuth, requirePartnerAuth } = require('../middleware/auth');
const { uploadBufferToS3 } = require('../utils/s3Storage');

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/pdf') cb(null, true);
    else cb(new Error('Only PDF files are allowed'));
  },
});

const router = express.Router();

async function getRazorpayConfig() {
  const settings = await PlatformSettings.findOne({ key: 'default' }).lean();
  if (settings?.razorpayEnabled && settings?.razorpayKeyId && settings?.razorpayKeySecret) {
    return {
      enabled: true,
      keyId: settings.razorpayKeyId.trim(),
      keySecret: settings.razorpayKeySecret.trim(),
      platformName: settings.platformName || 'INMY Business',
    };
  }
  const envId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const envSecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (envId && envSecret) {
    return {
      enabled: true,
      keyId: envId,
      keySecret: envSecret,
      platformName: settings?.platformName || 'INMY Business',
    };
  }
  return {
    enabled: false,
    keyId: '',
    keySecret: '',
    platformName: settings?.platformName || 'INMY Business',
  };
}

async function activatePackageForPartner(partnerId, pkg) {
  const now = new Date();
  const periodDays = Number(pkg.durationDays || (pkg.billingCycle === 'yearly' ? 365 : 30));
  const currentPeriodEnd = new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000);

  const partner = await Partner.findByIdAndUpdate(
    partnerId,
    {
      $set: {
        'subscription.billingMode': 'package',
        'subscription.planKey': pkg.key,
        'subscription.planName': pkg.name,
        'subscription.billingCycle': pkg.billingCycle,
        'subscription.planPrice': pkg.price,
        'subscription.perBillFee': Number(pkg.perBillFee || 0),
        'subscription.monthlyBillLimit': Number(pkg.monthlyBillLimit || 0),
        'subscription.monthlyBillsUsed': 0,
        'subscription.staffLimit': Number(pkg.staffLimit || 0),
        'subscription.paymentRequired': false,
        'subscription.status': 'ACTIVE',
        'subscription.currentPeriodStart': now,
        'subscription.currentPeriodEnd': currentPeriodEnd,
        'subscription.lastPaidAt': now,
      },
      $inc: {
        'subscription.totalPackagePaid': Number(pkg.price || 0),
      },
    },
    { new: true }
  ).select('-passwordHash -businessToolsPinHash');

  return { partner, periodDays };
}

async function settleCommissionForPartner(partner) {
  const due = Number(partner.subscription?.commissionDue || 0);
  const now = new Date();
  const currentMonth = getMonthKey(now);

  partner.subscription = {
    ...(partner.subscription?.toObject?.() || partner.subscription || {}),
    totalCommissionPaid: Number(partner.subscription?.totalCommissionPaid || 0) + due,
    commissionDue: 0,
    paymentRequired: false,
    status: 'ACTIVE',
    billingMonth: currentMonth,
    lastPaidAt: now,
  };
  await partner.save();

  const out = partner.toObject();
  delete out.passwordHash;
  delete out.businessToolsPinHash;
  return { partner: out, due };
}

function getMonthKey(date = new Date()) {
  return date.toISOString().slice(0, 7);
}

function computeSubscriptionState(partner) {
  const sub = partner?.subscription || {};
  if (partner?.isDemoShowcase || sub.planKey === 'DEMO_SHOWCASE') {
    return {
      billingMode: 'package',
      planKey: 'DEMO_SHOWCASE',
      planName: 'Customer Demo Showcase (Free)',
      billingCycle: 'monthly',
      planPrice: 0,
      perBillFee: 0,
      monthlyBillLimit: 0,
      monthlyBillsUsed: Number(sub.monthlyBillsUsed || 0),
      billsRemaining: null,
      staffLimit: 0,
      commissionPercentage: 0,
      commissionDue: 0,
      totalCommissionBilled: 0,
      totalCommissionPaid: 0,
      billingMonth: getMonthKey(),
      lastPaidAt: null,
      paymentRequired: false,
      status: 'ACTIVE',
      isExpired: false,
      isBlocked: false,
      isDemoShowcase: true,
      blockReason: '',
      daysLeft: 999,
      trialEndsAt: null,
      currentPeriodStart: null,
      currentPeriodEnd: null,
      platformFeeCollected: 0,
      billedCount: Number(sub.billedCount || 0),
    };
  }
  const now = new Date();
  const currentMonth = getMonthKey(now);
  const billingMode =
    sub.billingMode === 'pay_per_bill'
      ? 'per_bill'
      : sub.billingMode ||
        (sub.billingCycle === 'percentage' || sub.planKey === 'PERCENTAGE'
          ? 'percentage'
          : sub.billingCycle === 'per_bill' || sub.billingCycle === 'pay_per_bill' || sub.planKey === 'PER_BILL'
            ? 'per_bill'
            : 'package');

  const commissionPercentage = Number(sub.commissionPercentage || 0);
  const commissionDue = Number(sub.commissionDue || 0);
  const totalCommissionBilled = Number(sub.totalCommissionBilled || 0);
  const totalCommissionPaid = Number(sub.totalCommissionPaid || 0);
  const monthlyBillLimit = Number(sub.monthlyBillLimit || 0);
  const monthlyBillsUsed = Number(sub.monthlyBillsUsed || 0);
  const staffLimit = Number(sub.staffLimit || 0);

  let status = sub.status || 'ACTIVE';
  let isExpired = false;
  let isBlocked = false;
  let daysLeft = 0;
  let blockReason = '';

  const trialEndsAt = sub.trialEndsAt
    ? new Date(sub.trialEndsAt)
    : new Date(new Date(partner?.createdAt || now).getTime() + 30 * 24 * 60 * 60 * 1000);

  if (billingMode === 'percentage' || billingMode === 'per_bill') {
    const billingMonth = sub.billingMonth || currentMonth;
    const isMonthEndOverdue = billingMonth !== currentMonth && commissionDue > 0;
    isBlocked =
      Boolean(sub.paymentRequired) ||
      status === 'PAYMENT_REQUIRED' ||
      status === 'EXPIRED' ||
      isMonthEndOverdue;
    status = isBlocked ? 'PAYMENT_REQUIRED' : 'ACTIVE';
    if (isBlocked) {
      blockReason =
        billingMode === 'per_bill'
          ? `Month-end ₹${Number(sub.perBillFee || 1)}/bill payment (₹${commissionDue.toFixed(
              2
            )}) is pending. Please pay to unlock and use the Partner Dashboard.`
          : `Month-end percentage commission payment (₹${commissionDue.toFixed(
              2
            )}) is pending. Please pay to unlock and use the Partner Dashboard.`;
    }
    // Days left in current month
    const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    daysLeft = Math.max(0, Math.ceil((nextMonthStart.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)));
  } else {
    // Package mode
    if (status === 'TRIAL') {
      const diffMs = trialEndsAt.getTime() - now.getTime();
      daysLeft = Math.max(0, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
      isExpired = diffMs <= 0;
      isBlocked = isExpired || Boolean(sub.paymentRequired);
      if (isBlocked) status = 'PAYMENT_REQUIRED';
    } else if (status === 'ACTIVE') {
      if (sub.paymentRequired) {
        isExpired = true;
        isBlocked = true;
        status = 'PAYMENT_REQUIRED';
      } else if (sub.currentPeriodEnd) {
        const diffMs = new Date(sub.currentPeriodEnd).getTime() - now.getTime();
        daysLeft = Math.max(0, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
        isExpired = diffMs <= 0;
        isBlocked = isExpired;
        if (isBlocked) status = 'PAYMENT_REQUIRED';
      } else {
        isExpired = true;
        isBlocked = true;
        status = 'PAYMENT_REQUIRED';
      }
    } else {
      isExpired = true;
      isBlocked = true;
      status = 'PAYMENT_REQUIRED';
    }

    if (isBlocked) {
      blockReason =
        'Package payment is required or your 30-day package validity has expired. Please pay and activate a package to use the Partner Dashboard.';
    }
  }

  return {
    billingMode,
    feePayer: sub.feePayer || 'partner',
    planKey:
      sub.planKey ||
      (billingMode === 'percentage' ? 'PERCENTAGE' : billingMode === 'per_bill' ? 'PER_BILL' : 'BASIC'),
    planName:
      sub.planName ||
      (billingMode === 'percentage'
        ? `Per-Order Commission (${commissionPercentage}%)`
        : billingMode === 'per_bill'
          ? `₹${Number(sub.perBillFee || 1)} Per Bill`
          : 'INMY Business Basic'),
    billingCycle:
      billingMode === 'percentage'
        ? 'percentage'
        : billingMode === 'per_bill'
          ? 'per_bill'
          : sub.billingCycle || 'monthly',
    planPrice: Number(sub.planPrice || 0),
    perBillFee: Number(sub.perBillFee || 0),
    monthlyBillLimit,
    monthlyBillsUsed,
    billsRemaining: monthlyBillLimit > 0 ? Math.max(0, monthlyBillLimit - monthlyBillsUsed) : null,
    staffLimit,
    commissionPercentage,
    commissionDue,
    totalCommissionBilled,
    totalCommissionPaid,
    billingMonth: sub.billingMonth || currentMonth,
    lastPaidAt: sub.lastPaidAt || null,
    paymentRequired: Boolean(sub.paymentRequired) || isBlocked,
    status,
    isExpired,
    isBlocked,
    blockReason,
    daysLeft,
    trialEndsAt,
    currentPeriodStart: sub.currentPeriodStart || null,
    currentPeriodEnd: sub.currentPeriodEnd || null,
    platformFeeCollected: Number(sub.platformFeeCollected || 0),
    billedCount: Number(sub.billedCount || 0),
  };
}

// Partner or Staff: upload generated bill PDF to cloud for WhatsApp link sharing
router.post('/upload-bill-pdf', pdfUpload.single('pdf'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'PDF file is required' });
    const url = await uploadBufferToS3(
      req.file.buffer,
      req.file.originalname || 'invoice.pdf',
      'application/pdf',
      'bills'
    );
    if (!url) return res.status(500).json({ message: 'Failed to store PDF' });
    return res.json({ pdfUrl: url });
  } catch (err) {
    next(err);
  }
});

// Public / Partner / Staff / Manager: list active packages & percentage options
router.get('/packages', async (_req, res, next) => {
  try {
    await ensureDefaultPackages();
    const [packages, platform] = await Promise.all([
      SubscriptionPackage.find({ isActive: true }).sort({ price: 1 }).lean(),
      PlatformSettings.findOne({ key: 'default' }).select('percentageOptions').lean(),
    ]);
    const percentageOptions =
      Array.isArray(platform?.percentageOptions) && platform.percentageOptions.length > 0
        ? platform.percentageOptions
        : [0.5, 0.8, 1];
    return res.json({ packages, percentageOptions });
  } catch (err) {
    next(err);
  }
});

// Partner: toggle feePayer ('partner' | 'customer') for percentage / per_bill modes
router.patch('/fee-payer', requirePartnerAuth, async (req, res, next) => {
  try {
    const feePayer = req.body.feePayer === 'customer' ? 'customer' : 'partner';
    const partner = await Partner.findByIdAndUpdate(
      req.partnerId,
      { $set: { 'subscription.feePayer': feePayer } },
      { new: true }
    ).select('-passwordHash -businessToolsPinHash');
    return res.json({
      partner,
      subscription: computeSubscriptionState(partner),
    });
  } catch (err) {
    next(err);
  }
});

// Partner: get current subscription + available packages + support contacts
router.get('/my', requirePartnerAuth, async (req, res, next) => {
  try {
    await ensureDefaultPackages();
    const InmyStaff = require('../models/InmyStaff');
    const InmyManager = require('../models/InmyManager');
    const [packages, rzp, staffObj] = await Promise.all([
      SubscriptionPackage.find({ isActive: true }).sort({ price: 1 }).lean(),
      getRazorpayConfig(),
      req.partner?.createdByInmyStaffId
        ? InmyStaff.findById(req.partner.createdByInmyStaffId).select('name mobile managerId').lean()
        : Promise.resolve(null),
    ]);
    const managerObj = staffObj?.managerId
      ? await InmyManager.findById(staffObj.managerId).select('name mobile roleTitle').lean()
      : await InmyManager.findOne({ isActive: true }).select('name mobile roleTitle').lean();
    const subscription = computeSubscriptionState(req.partner);
    return res.json({
      subscription,
      packages,
      razorpayEnabled: rzp.enabled,
      razorpayKeyId: rzp.enabled ? rzp.keyId : '',
      supportContacts: {
        staff: staffObj ? { name: staffObj.name, mobile: staffObj.mobile } : null,
        manager: managerObj ? { name: managerObj.name, mobile: managerObj.mobile, roleTitle: managerObj.roleTitle } : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Partner: get notifications sent by Manager (All Partners, By Business Category, or Specific Partner)
router.get('/notifications', requirePartnerAuth, async (req, res, next) => {
  try {
    const PlatformNotification = require('../models/PlatformNotification');
    const businessType = req.partner?.businessType || 'restaurant';
    const notifications = await PlatformNotification.find({
      $or: [
        { targetType: 'ALL_PARTNERS' },
        { targetType: 'PARTNER_BY_CATEGORY', targetBusinessCategory: businessType },
        { targetType: 'SPECIFIC_PARTNER', targetPartnerId: req.partnerId },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();
    return res.json({ notifications });
  } catch (err) {
    next(err);
  }
});

// Partner: get Razorpay public config
router.get('/razorpay/config', requirePartnerAuth, async (_req, res, next) => {
  try {
    const rzp = await getRazorpayConfig();
    return res.json({ enabled: rzp.enabled, keyId: rzp.enabled ? rzp.keyId : '' });
  } catch (err) {
    next(err);
  }
});

// Partner: create Razorpay order for package or commission payment
router.post('/razorpay/create-order', requirePartnerAuth, async (req, res, next) => {
  try {
    await ensureDefaultPackages();
    const rzp = await getRazorpayConfig();
    if (!rzp.enabled) {
      return res.status(400).json({ message: 'Razorpay is not configured by Admin.' });
    }

    const { type, packageId, packageKey } = req.body;
    let amountRupees = 0;
    let description = '';
    const notes = {
      partnerId: req.partnerId.toString(),
      username: req.partner.username,
      type: type === 'commission' ? 'commission' : 'package',
    };

    if (type === 'commission') {
      amountRupees = Number(req.partner.subscription?.commissionDue || 0);
      if (amountRupees <= 0) {
        return res.status(400).json({ message: 'No pending commission due to pay.' });
      }
      description = `Month-End Commission Settlement (${req.partner.subscription?.commissionPercentage || 0}%)`;
    } else {
      const pkg = packageId
        ? await SubscriptionPackage.findById(packageId)
        : await SubscriptionPackage.findOne({ key: String(packageKey || '').toUpperCase() });
      if (!pkg || !pkg.isActive) {
        return res.status(404).json({ message: 'Subscription package not found or inactive' });
      }
      amountRupees = Number(pkg.price || 0);
      if (amountRupees <= 0) {
        return res.status(400).json({ message: 'Package amount must be greater than 0 for Razorpay.' });
      }
      description = `${pkg.name} (30 Days)`;
      notes.packageId = pkg._id.toString();
      notes.packageKey = pkg.key;
    }

    const amountPaise = Math.round(amountRupees * 100);
    const authHeader = Buffer.from(`${rzp.keyId}:${rzp.keySecret}`).toString('base64');
    const receipt = `inmy_${req.partnerId.toString().slice(-6)}_${Date.now()}`;

    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt,
        notes,
      }),
    });

    const rzpData = await rzpRes.json();
    if (!rzpRes.ok) {
      return res.status(502).json({
        message: rzpData?.error?.description || 'Failed to create Razorpay order',
      });
    }

    return res.json({
      order: rzpData,
      keyId: rzp.keyId,
      platformName: rzp.platformName,
      amount: amountPaise,
      currency: 'INR',
      description,
      prefill: {
        name: req.partner.ownerName || req.partner.restaurantName || '',
        email: req.partner.email || '',
        contact: req.partner.mobile || '',
      },
    });
  } catch (err) {
    next(err);
  }
});

// Partner: verify Razorpay payment signature and activate package / unlock commission
router.post('/razorpay/verify', requirePartnerAuth, async (req, res, next) => {
  try {
    await ensureDefaultPackages();
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      type,
      packageId,
      packageKey,
    } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ message: 'Incomplete Razorpay payment verification payload.' });
    }

    const rzp = await getRazorpayConfig();
    if (!rzp.enabled) {
      return res.status(400).json({ message: 'Razorpay is not configured.' });
    }

    const expectedSignature = crypto
      .createHmac('sha256', rzp.keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const sigBuf = Buffer.from(String(razorpay_signature), 'utf8');
    const expBuf = Buffer.from(expectedSignature, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return res.status(400).json({ message: 'Invalid Razorpay payment signature.' });
    }

    if (type === 'commission') {
      const partner = await Partner.findById(req.partnerId);
      if (!partner) return res.status(404).json({ message: 'Partner not found' });
      const { partner: out, due } = await settleCommissionForPartner(partner);
      return res.json({
        message: `Razorpay payment verified! Commission of ₹${due.toFixed(2)} settled.`,
        paymentId: razorpay_payment_id,
        partner: out,
        subscription: computeSubscriptionState(partner),
      });
    }

    const pkg = packageId
      ? await SubscriptionPackage.findById(packageId)
      : await SubscriptionPackage.findOne({ key: String(packageKey || '').toUpperCase() });

    if (!pkg || !pkg.isActive) {
      return res.status(404).json({ message: 'Subscription package not found or inactive' });
    }

    const { partner, periodDays } = await activatePackageForPartner(req.partnerId, pkg);
    return res.json({
      message: `Razorpay payment verified! ${pkg.name} activated for ${periodDays} days.`,
      paymentId: razorpay_payment_id,
      partner,
      subscription: computeSubscriptionState(partner),
    });
  } catch (err) {
    next(err);
  }
});

// Partner: subscribe / pay for / switch to a package (direct fallback when Razorpay is disabled)
router.post('/subscribe', requirePartnerAuth, async (req, res, next) => {
  try {
    await ensureDefaultPackages();
    const rzp = await getRazorpayConfig();
    if (rzp.enabled) {
      return res.status(402).json({ message: 'Please complete payment via Razorpay.' });
    }

    const { packageId, packageKey } = req.body;
    const pkg = packageId
      ? await SubscriptionPackage.findById(packageId)
      : await SubscriptionPackage.findOne({ key: String(packageKey || '').toUpperCase() });

    if (!pkg || !pkg.isActive) {
      return res.status(404).json({ message: 'Subscription package not found or inactive' });
    }

    const { partner, periodDays } = await activatePackageForPartner(req.partnerId, pkg);
    return res.json({
      message: `Activated ${pkg.name} for ${periodDays} days!`,
      partner,
      subscription: computeSubscriptionState(partner),
    });
  } catch (err) {
    next(err);
  }
});

// Partner: pay pending month-end percentage commission (direct fallback when Razorpay is disabled)
router.post('/pay-commission', requirePartnerAuth, async (req, res, next) => {
  try {
    const rzp = await getRazorpayConfig();
    if (rzp.enabled) {
      return res.status(402).json({ message: 'Please complete commission payment via Razorpay.' });
    }

    const partner = await Partner.findById(req.partnerId);
    if (!partner) return res.status(404).json({ message: 'Partner not found' });

    const { partner: out, due } = await settleCommissionForPartner(partner);
    return res.json({
      message: `Commission payment of ₹${due.toFixed(2)} recorded. Dashboard unlocked!`,
      partner: out,
      subscription: computeSubscriptionState(partner),
    });
  } catch (err) {
    next(err);
  }
});

// Admin: list all packages, percentage options & platform billing totals
router.get('/admin/packages', requireAdminAuth, async (_req, res, next) => {
  try {
    await ensureDefaultPackages();
    const [packages, platform, partnerAgg] = await Promise.all([
      SubscriptionPackage.find().sort({ price: 1 }).lean(),
      PlatformSettings.findOne({ key: 'default' }).select('percentageOptions').lean(),
      Partner.aggregate([
        {
          $group: {
            _id: null,
            totalPlatformFees: { $sum: { $ifNull: ['$subscription.platformFeeCollected', 0] } },
            totalCommissionBilled: { $sum: { $ifNull: ['$subscription.totalCommissionBilled', 0] } },
            totalCommissionDue: { $sum: { $ifNull: ['$subscription.commissionDue', 0] } },
            totalCommissionPaid: { $sum: { $ifNull: ['$subscription.totalCommissionPaid', 0] } },
            totalBilledCount: { $sum: { $ifNull: ['$subscription.billedCount', 0] } },
            activePaidPartners: {
              $sum: { $cond: [{ $eq: ['$subscription.status', 'ACTIVE'] }, 1, 0] },
            },
            packagePartners: {
              $sum: { $cond: [{ $eq: ['$subscription.billingMode', 'package'] }, 1, 0] },
            },
            percentagePartners: {
              $sum: { $cond: [{ $eq: ['$subscription.billingMode', 'percentage'] }, 1, 0] },
            },
          },
        },
      ]),
    ]);
    const percentageOptions =
      Array.isArray(platform?.percentageOptions) && platform.percentageOptions.length > 0
        ? platform.percentageOptions
        : [0.5, 0.8, 1];
    return res.json({
      packages,
      percentageOptions,
      stats: partnerAgg[0] || {
        totalPlatformFees: 0,
        totalCommissionBilled: 0,
        totalCommissionDue: 0,
        totalCommissionPaid: 0,
        totalBilledCount: 0,
        activePaidPartners: 0,
        packagePartners: 0,
        percentagePartners: 0,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Admin: update available percentage options (e.g. [0.5, 0.8, 1])
router.put('/admin/percentage-options', requireAdminAuth, async (req, res, next) => {
  try {
    const raw = Array.isArray(req.body.percentageOptions) ? req.body.percentageOptions : [];
    const cleaned = Array.from(
      new Set(
        raw
          .map((n) => Number(n))
          .filter((n) => Number.isFinite(n) && n > 0 && n <= 100)
      )
    ).sort((a, b) => a - b);

    if (cleaned.length === 0) {
      return res.status(400).json({ message: 'At least one valid percentage option (> 0) is required.' });
    }

    const platform = await PlatformSettings.findOneAndUpdate(
      { key: 'default' },
      { $set: { percentageOptions: cleaned } },
      { new: true, upsert: true }
    ).lean();

    return res.json({ percentageOptions: platform.percentageOptions });
  } catch (err) {
    next(err);
  }
});

const packageSchema = z.object({
  key: z.string().trim().min(2).optional(),
  name: z.string().trim().min(2),
  billingCycle: z.enum(['monthly', 'yearly', 'pay_per_bill']).default('monthly'),
  price: z.number().min(0),
  perBillFee: z.number().min(0).default(0),
  monthlyBillLimit: z.number().min(0).default(0),
  staffLimit: z.number().min(0).default(0),
  durationDays: z.number().min(1).default(30),
  isRecommended: z.boolean().optional().default(false),
  description: z.string().trim().optional().default(''),
  features: z.array(z.string()).optional().default([]),
  isActive: z.boolean().optional().default(true),
});

router.post('/admin/packages', requireAdminAuth, async (req, res, next) => {
  try {
    const parsed = packageSchema.safeParse({
      ...req.body,
      price: Number(req.body.price ?? 0),
      perBillFee: Number(req.body.perBillFee ?? 0),
      monthlyBillLimit: Number(req.body.monthlyBillLimit ?? 0),
      staffLimit: Number(req.body.staffLimit ?? 0),
      durationDays: Number(req.body.durationDays ?? 30),
    });
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });

    const d = parsed.data;
    const key = (d.key || d.name.replace(/[^a-zA-Z0-9]+/g, '_')).toUpperCase();
    const pkg = await SubscriptionPackage.create({ ...d, key });
    return res.status(201).json({ package: pkg });
  } catch (err) {
    next(err);
  }
});

router.put('/admin/packages/:id', requireAdminAuth, async (req, res, next) => {
  try {
    const updates = { ...req.body };
    if (updates.price !== undefined) updates.price = Number(updates.price);
    if (updates.perBillFee !== undefined) updates.perBillFee = Number(updates.perBillFee);
    if (updates.monthlyBillLimit !== undefined) updates.monthlyBillLimit = Number(updates.monthlyBillLimit);
    if (updates.staffLimit !== undefined) updates.staffLimit = Number(updates.staffLimit);
    if (updates.durationDays !== undefined) updates.durationDays = Number(updates.durationDays);
    const pkg = await SubscriptionPackage.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true }
    );
    if (!pkg) return res.status(404).json({ message: 'Package not found' });
    return res.json({ package: pkg });
  } catch (err) {
    next(err);
  }
});

router.delete('/admin/packages/:id', requireAdminAuth, async (req, res, next) => {
  try {
    await SubscriptionPackage.findByIdAndDelete(req.params.id);
    return res.json({ message: 'Package deleted' });
  } catch (err) {
    next(err);
  }
});

// Admin: assign, switch billing mode (package <-> percentage), renew, mark paid, or require payment
router.put('/admin/partner/:partnerId', requireAdminAuth, async (req, res, next) => {
  try {
    await ensureDefaultPackages();
    const { action, packageId, packageKey, commissionPercentage, paid, extendDays } = req.body;
    const partner = await Partner.findById(req.params.partnerId);
    if (!partner) return res.status(404).json({ message: 'Partner not found' });

    const now = new Date();
    const currentMonth = getMonthKey(now);
    const prevSub = partner.subscription?.toObject?.() || partner.subscription || {};

    if (action === 'SWITCH_TO_PERCENTAGE') {
      const pct = Math.min(100, Math.max(0, Number(commissionPercentage ?? prevSub.commissionPercentage ?? 0.5)));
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
    } else if (action === 'SWITCH_TO_PER_BILL') {
      const fee = Math.max(0, Number(req.body.perBillFee ?? 1));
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
    } else if (action === 'MARK_COMMISSION_PAID') {
      const due = Number(prevSub.commissionDue || 0);
      partner.subscription = {
        ...prevSub,
        totalCommissionPaid: Number(prevSub.totalCommissionPaid || 0) + due,
        commissionDue: 0,
        paymentRequired: false,
        status: 'ACTIVE',
        billingMonth: currentMonth,
        lastPaidAt: now,
      };
    } else if (action === 'REQUIRE_PAYMENT') {
      partner.subscription = {
        ...prevSub,
        paymentRequired: true,
        status: 'PAYMENT_REQUIRED',
      };
    } else if (action === 'EXTEND_TRIAL') {
      const days = Math.max(1, Number(extendDays || 30));
      const base =
        prevSub.trialEndsAt && new Date(prevSub.trialEndsAt) > now
          ? new Date(prevSub.trialEndsAt)
          : now;
      partner.subscription = {
        ...prevSub,
        billingMode: 'package',
        status: 'ACTIVE',
        paymentRequired: false,
        currentPeriodEnd: new Date(base.getTime() + days * 24 * 60 * 60 * 1000),
      };
    } else if (action === 'SWITCH_TO_PACKAGE' || packageId || packageKey) {
      const pkg = packageId
        ? await SubscriptionPackage.findById(packageId)
        : await SubscriptionPackage.findOne({ key: String(packageKey || 'BASIC').toUpperCase() });
      if (!pkg) return res.status(404).json({ message: 'Package not found' });

      const isPaid = paid !== false;
      const periodDays = Number(pkg.durationDays || 30);
      partner.subscription = {
        ...prevSub,
        billingMode: 'package',
        planKey: pkg.key,
        planName: pkg.name,
        billingCycle: pkg.billingCycle,
        planPrice: pkg.price,
        perBillFee: Number(pkg.perBillFee || 0),
        monthlyBillLimit: Number(pkg.monthlyBillLimit || 0),
        monthlyBillsUsed: isPaid ? 0 : Number(prevSub.monthlyBillsUsed || 0),
        staffLimit: Number(pkg.staffLimit || 0),
        paymentRequired: !isPaid,
        status: isPaid ? 'ACTIVE' : 'PAYMENT_REQUIRED',
        currentPeriodStart: isPaid ? now : prevSub.currentPeriodStart || null,
        currentPeriodEnd: isPaid ? new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000) : null,
        lastPaidAt: isPaid ? now : prevSub.lastPaidAt || null,
      };
    }

    await partner.save();
    const out = partner.toObject();
    delete out.passwordHash;
    delete out.businessToolsPinHash;
    return res.json({ partner: out, subscription: computeSubscriptionState(partner) });
  } catch (err) {
    next(err);
  }
});

module.exports = { router, computeSubscriptionState };
