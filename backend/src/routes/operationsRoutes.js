const express = require('express');
const {
  requireAdminAuth,
  requireInmyManagerAuth,
  requireInmyStaffAuth,
} = require('../middleware/auth');
const FollowUpLead = require('../models/FollowUpLead');
const ProductProjectRecord = require('../models/ProductProjectRecord');
const PrivateDirectPayout = require('../models/PrivateDirectPayout');
const DemoAssignment = require('../models/DemoAssignment');
const QuickSupportItem = require('../models/QuickSupportItem');
const InmyStaff = require('../models/InmyStaff');
const InmyManager = require('../models/InmyManager');
const Partner = require('../models/Partner');
const AttendanceLog = require('../models/AttendanceLog');
const InmyStaffPayout = require('../models/InmyStaffPayout');

const router = express.Router();

function normalizeLeadsInput(body) {
  const rawList = Array.isArray(body.leads) ? body.leads : [body];
  return rawList
    .map((item) => ({
      customerName: String(item.customerName || item.name || '').trim(),
      businessName: String(item.businessName || item.shopName || '').trim(),
      mobile: String(item.mobile || item.phone || '').trim(),
      city: String(item.city || '').trim(),
      category: String(item.category || '').trim(),
      feedback: String(item.feedback || item.notes || '').trim(),
      dailyTargetDate: String(item.dailyTargetDate || body.dailyTargetDate || new Date().toISOString().slice(0, 10)),
    }))
    .filter((l) => l.customerName && l.mobile);
}

// =====================================================================
// 1. FOLLOW-UPS (Admin, Manager, Staff)
// =====================================================================

router.get('/admin/followups', requireAdminAuth, async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.staffId) filter.assignedStaffId = req.query.staffId;
    if (req.query.managerId) filter.assignedManagerId = req.query.managerId;
    if (req.query.status && req.query.status !== 'ALL') filter.status = req.query.status;

    const [followups, staffList, managers] = await Promise.all([
      FollowUpLead.find(filter)
        .populate('assignedStaffId', 'name mobile username')
        .populate('assignedManagerId', 'name mobile username')
        .sort({ createdAt: -1 })
        .limit(500)
        .lean(),
      InmyStaff.find({ isActive: true }).select('name mobile username managerId').sort({ name: 1 }).lean(),
      InmyManager.find({ isActive: true }).select('name mobile username').sort({ name: 1 }).lean(),
    ]);

    return res.json({ followups, staffList, managers });
  } catch (err) {
    next(err);
  }
});

router.post('/admin/followups', requireAdminAuth, async (req, res, next) => {
  try {
    const leads = normalizeLeadsInput(req.body);
    if (leads.length === 0) {
      return res.status(400).json({ message: 'At least one valid lead with name and mobile is required' });
    }

    const assignedRole = req.body.assignedRole === 'inmy_manager' ? 'inmy_manager' : 'inmy_staff';
    const assignedStaffId = assignedRole === 'inmy_staff' ? req.body.assignedStaffId || null : null;
    const assignedManagerId = assignedRole === 'inmy_manager' ? req.body.assignedManagerId || null : null;

    if (assignedRole === 'inmy_staff' && !assignedStaffId) {
      return res.status(400).json({ message: 'Please select an INMY Staff to assign' });
    }
    if (assignedRole === 'inmy_manager' && !assignedManagerId) {
      return res.status(400).json({ message: 'Please select an INMY Manager to assign' });
    }

    const docs = await FollowUpLead.insertMany(
      leads.map((l) => ({
        ...l,
        assignedRole,
        assignedStaffId,
        assignedManagerId,
        assignedByRole: 'admin',
        assignedByName: req.admin?.name || 'Admin',
        status: 'PENDING',
      }))
    );

    return res.status(201).json({ count: docs.length, followups: docs });
  } catch (err) {
    next(err);
  }
});

router.get('/manager/followups', requireInmyManagerAuth, async (req, res, next) => {
  try {
    const teamStaff = await InmyStaff.find({ managerId: req.inmyManagerId, isActive: true })
      .select('name mobile username')
      .sort({ name: 1 })
      .lean();
    const staffIds = teamStaff.map((s) => s._id);

    const filter = {
      $or: [
        { assignedManagerId: req.inmyManagerId },
        ...(staffIds.length > 0 ? [{ assignedStaffId: { $in: staffIds } }] : []),
      ],
    };
    if (req.query.staffId) {
      filter.assignedStaffId = req.query.staffId;
    }

    const followups = await FollowUpLead.find(filter)
      .populate('assignedStaffId', 'name mobile username')
      .populate('assignedManagerId', 'name mobile username')
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();

    return res.json({ followups, staffList: teamStaff });
  } catch (err) {
    next(err);
  }
});

router.post('/manager/followups', requireInmyManagerAuth, async (req, res, next) => {
  try {
    const leads = normalizeLeadsInput(req.body);
    if (leads.length === 0) {
      return res.status(400).json({ message: 'At least one valid lead with name and mobile is required' });
    }

    const assignToSelf = req.body.assignedRole === 'inmy_manager' || !req.body.assignedStaffId;
    const assignedRole = assignToSelf ? 'inmy_manager' : 'inmy_staff';
    const assignedStaffId = assignToSelf ? null : req.body.assignedStaffId;
    const assignedManagerId = assignToSelf ? req.inmyManagerId : null;

    const docs = await FollowUpLead.insertMany(
      leads.map((l) => ({
        ...l,
        assignedRole,
        assignedStaffId,
        assignedManagerId,
        assignedByRole: 'inmy_manager',
        assignedByName: req.inmyManager?.name || 'Manager',
        status: 'PENDING',
      }))
    );

    return res.status(201).json({ count: docs.length, followups: docs });
  } catch (err) {
    next(err);
  }
});

router.patch('/manager/followups/:id', requireInmyManagerAuth, async (req, res, next) => {
  try {
    const lead = await FollowUpLead.findById(req.params.id);
    if (!lead) return res.status(404).json({ message: 'Follow-up lead not found' });

    const nextStatus = req.body.status || lead.status;
    const nextFeedback = req.body.feedback !== undefined ? String(req.body.feedback) : lead.feedback;
    lead.status = nextStatus;
    lead.feedback = nextFeedback;
    if (req.body.nextFollowUpDate !== undefined) lead.nextFollowUpDate = String(req.body.nextFollowUpDate);
    lead.lastCalledAt = new Date();
    lead.history.push({
      status: nextStatus,
      feedback: nextFeedback,
      updatedByRole: 'inmy_manager',
      updatedByName: req.inmyManager?.name || 'Manager',
    });
    await lead.save();

    return res.json({ followup: lead });
  } catch (err) {
    next(err);
  }
});

router.get('/staff/followups', requireInmyStaffAuth, async (req, res, next) => {
  try {
    const followups = await FollowUpLead.find({ assignedStaffId: req.inmyStaffId })
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();
    return res.json({ followups });
  } catch (err) {
    next(err);
  }
});

router.post('/staff/followups', requireInmyStaffAuth, async (req, res, next) => {
  try {
    const leads = normalizeLeadsInput(req.body);
    if (leads.length === 0) {
      return res.status(400).json({ message: 'Customer name and mobile are required' });
    }
    const doc = await FollowUpLead.create({
      ...leads[0],
      assignedRole: 'inmy_staff',
      assignedStaffId: req.inmyStaffId,
      assignedByRole: 'inmy_staff',
      assignedByName: req.inmyStaff?.name || 'Staff',
      status: req.body.status || 'PENDING',
    });
    return res.status(201).json({ followup: doc });
  } catch (err) {
    next(err);
  }
});

router.patch('/staff/followups/:id', requireInmyStaffAuth, async (req, res, next) => {
  try {
    const lead = await FollowUpLead.findOne({ _id: req.params.id, assignedStaffId: req.inmyStaffId });
    if (!lead) return res.status(404).json({ message: 'Follow-up lead not found' });

    const nextStatus = req.body.status || lead.status;
    const nextFeedback = req.body.feedback !== undefined ? String(req.body.feedback) : lead.feedback;
    lead.status = nextStatus;
    lead.feedback = nextFeedback;
    if (req.body.nextFollowUpDate !== undefined) lead.nextFollowUpDate = String(req.body.nextFollowUpDate);
    lead.lastCalledAt = new Date();
    lead.history.push({
      status: nextStatus,
      feedback: nextFeedback,
      updatedByRole: 'inmy_staff',
      updatedByName: req.inmyStaff?.name || 'Staff',
    });
    await lead.save();

    return res.json({ followup: lead });
  } catch (err) {
    next(err);
  }
});

// =====================================================================
// 2. PRODUCT MANAGEMENT (Local Software Bills + Admin-Only Cloud/Infra)
// =====================================================================

router.get('/admin/products', requireAdminAuth, async (_req, res, next) => {
  try {
    const records = await ProductProjectRecord.find()
      .populate('assignedStaffId', 'name mobile username')
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ records });
  } catch (err) {
    next(err);
  }
});

router.post('/admin/products', requireAdminAuth, async (req, res, next) => {
  try {
    const totalAmount = Math.max(0, Number(req.body.totalAmount || 0));
    const advancePaid = Math.min(totalAmount, Math.max(0, Number(req.body.advancePaid || 0)));
    const record = await ProductProjectRecord.create({
      invoiceNumber: req.body.invoiceNumber || `INMY-SW-${Date.now().toString().slice(-6)}`,
      clientName: String(req.body.clientName || '').trim(),
      businessName: String(req.body.businessName || '').trim(),
      mobile: String(req.body.mobile || '').trim(),
      email: String(req.body.email || '').trim(),
      projectUrl: String(req.body.projectUrl || '').trim(),
      defaultAdminId: String(req.body.defaultAdminId || '').trim(),
      defaultAdminPassword: String(req.body.defaultAdminPassword || '').trim(),
      modulesSold: Array.isArray(req.body.modulesSold) ? req.body.modulesSold : [],
      totalAmount,
      advancePaid,
      balanceDue: Math.max(0, totalAmount - advancePaid),
      notes: String(req.body.notes || '').trim(),
      createdByRole: 'admin',
      createdById: req.adminId,
      createdByName: req.admin?.name || 'Admin',
      adminInfra: req.body.adminInfra || {},
    });
    return res.status(201).json({ record });
  } catch (err) {
    next(err);
  }
});

router.put('/admin/products/:id', requireAdminAuth, async (req, res, next) => {
  try {
    const record = await ProductProjectRecord.findById(req.params.id);
    if (!record) return res.status(404).json({ message: 'Product record not found' });

    const fields = ['invoiceNumber', 'clientName', 'businessName', 'mobile', 'email', 'projectUrl', 'defaultAdminId', 'defaultAdminPassword', 'notes'];
    for (const f of fields) {
      if (req.body[f] !== undefined) record[f] = String(req.body[f]).trim();
    }
    if (Array.isArray(req.body.modulesSold)) record.modulesSold = req.body.modulesSold;
    if (req.body.totalAmount !== undefined || req.body.advancePaid !== undefined) {
      const total = Math.max(0, Number(req.body.totalAmount ?? record.totalAmount));
      const adv = Math.min(total, Math.max(0, Number(req.body.advancePaid ?? record.advancePaid)));
      record.totalAmount = total;
      record.advancePaid = adv;
      record.balanceDue = Math.max(0, total - adv);
    }
    if (req.body.adminInfra) {
      record.adminInfra = { ...(record.adminInfra?.toObject?.() || record.adminInfra || {}), ...req.body.adminInfra };
    }
    await record.save();
    return res.json({ record });
  } catch (err) {
    next(err);
  }
});

router.delete('/admin/products/:id', requireAdminAuth, async (req, res, next) => {
  try {
    await ProductProjectRecord.findByIdAndDelete(req.params.id);
    return res.json({ message: 'Deleted' });
  } catch (err) {
    next(err);
  }
});

router.get('/manager/products', requireInmyManagerAuth, async (_req, res, next) => {
  try {
    // Strictly exclude adminInfra from Manager responses
    const records = await ProductProjectRecord.find()
      .select('-adminInfra')
      .populate('assignedStaffId', 'name mobile username')
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ records });
  } catch (err) {
    next(err);
  }
});

async function upsertProductRecord(filterInvoice, payload) {
  const totalAmount = Math.max(0, Number(payload.totalAmount || 0));
  const advancePaid = Math.min(totalAmount, Math.max(0, Number(payload.advancePaid || 0)));
  const balanceDue = Math.max(0, totalAmount - advancePaid);
  const isPaidFull = totalAmount > 0 && balanceDue === 0;
  const confirmationSigned = Boolean(payload.confirmationSigned);
  const amountCollected = Boolean(payload.amountCollected || isPaidFull);
  const billingStatus = amountCollected
    ? confirmationSigned
      ? 'COMPLETED'
      : 'AMOUNT_COLLECTED'
    : confirmationSigned
      ? 'CONFIRMATION_SIGNED'
      : 'ADVANCE_PENDING';

  const docData = {
    ...payload,
    totalAmount,
    advancePaid,
    balanceDue,
    confirmationSigned,
    ...(confirmationSigned ? { confirmationSignedAt: new Date() } : {}),
    amountCollected,
    ...(amountCollected ? { amountCollectedAt: new Date() } : {}),
    billingStatus,
  };

  if (filterInvoice) {
    const existing = await ProductProjectRecord.findOne({ invoiceNumber: filterInvoice });
    if (existing) {
      Object.assign(existing, docData);
      await existing.save();
      return existing;
    }
  }
  return ProductProjectRecord.create(docData);
}

async function applyBillingStatusUpdate(record, body) {
  if (body.confirmationSigned !== undefined) {
    record.confirmationSigned = Boolean(body.confirmationSigned);
    record.confirmationSignedAt = record.confirmationSigned ? new Date() : null;
  }
  if (body.amountCollected !== undefined) {
    record.amountCollected = Boolean(body.amountCollected);
    record.amountCollectedAt = record.amountCollected ? new Date() : null;
    if (record.amountCollected && body.collectBalance !== false) {
      record.advancePaid = record.totalAmount;
      record.balanceDue = 0;
    }
  }
  if (record.amountCollected && record.confirmationSigned) {
    record.billingStatus = 'COMPLETED';
  } else if (record.amountCollected) {
    record.billingStatus = 'AMOUNT_COLLECTED';
  } else if (record.confirmationSigned) {
    record.billingStatus = 'CONFIRMATION_SIGNED';
  } else {
    record.billingStatus = 'ADVANCE_PENDING';
  }
  await record.save();
  return record;
}

router.post('/manager/products', requireInmyManagerAuth, async (req, res, next) => {
  try {
    const inv = String(req.body.invoiceNumber || `INMY-SW-${Date.now().toString().slice(-6)}`).trim();
    const record = await upsertProductRecord(inv, {
      invoiceNumber: inv,
      clientName: String(req.body.clientName || '').trim(),
      businessName: String(req.body.businessName || '').trim(),
      mobile: String(req.body.mobile || '').trim(),
      email: String(req.body.email || '').trim(),
      projectUrl: String(req.body.projectUrl || '').trim(),
      defaultAdminId: String(req.body.defaultAdminId || '').trim(),
      defaultAdminPassword: String(req.body.defaultAdminPassword || '').trim(),
      modulesSold: Array.isArray(req.body.modulesSold) ? req.body.modulesSold : [],
      totalAmount: req.body.totalAmount,
      advancePaid: req.body.advancePaid,
      paymentMode: String(req.body.paymentMode || 'UPI / Bank Transfer').trim(),
      responsibleStaffName: String(req.body.responsibleStaffName || '').trim(),
      responsibleStaffMobile: String(req.body.responsibleStaffMobile || '').trim(),
      confirmationSigned: req.body.confirmationSigned,
      notes: String(req.body.notes || '').trim(),
      createdByRole: 'inmy_manager',
      createdById: req.inmyManagerId,
      createdByName: req.inmyManager?.name || 'Manager',
      assignedStaffId: req.body.assignedStaffId || null,
    });
    const safe = record.toObject();
    delete safe.adminInfra;
    return res.status(201).json({ record: safe });
  } catch (err) {
    next(err);
  }
});

router.patch('/admin/products/:id/billing-status', requireAdminAuth, async (req, res, next) => {
  try {
    const record = await ProductProjectRecord.findById(req.params.id);
    if (!record) return res.status(404).json({ message: 'Bill record not found' });
    await applyBillingStatusUpdate(record, req.body);
    return res.json({ record });
  } catch (err) {
    next(err);
  }
});

router.patch('/manager/products/:id/billing-status', requireInmyManagerAuth, async (req, res, next) => {
  try {
    const record = await ProductProjectRecord.findById(req.params.id);
    if (!record) return res.status(404).json({ message: 'Bill record not found' });
    await applyBillingStatusUpdate(record, req.body);
    const safe = record.toObject();
    delete safe.adminInfra;
    return res.json({ record: safe });
  } catch (err) {
    next(err);
  }
});

router.get('/staff/products', requireInmyStaffAuth, async (req, res, next) => {
  try {
    // Strictly exclude adminInfra from Staff responses
    const records = await ProductProjectRecord.find({
      $or: [{ createdById: req.inmyStaffId }, { assignedStaffId: req.inmyStaffId }],
    })
      .select('-adminInfra')
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ records });
  } catch (err) {
    next(err);
  }
});

router.post('/staff/products', requireInmyStaffAuth, async (req, res, next) => {
  try {
    const inv = String(req.body.invoiceNumber || `INMY-SW-${Date.now().toString().slice(-6)}`).trim();
    const record = await upsertProductRecord(inv, {
      invoiceNumber: inv,
      clientName: String(req.body.clientName || '').trim(),
      businessName: String(req.body.businessName || '').trim(),
      mobile: String(req.body.mobile || '').trim(),
      email: String(req.body.email || '').trim(),
      projectUrl: String(req.body.projectUrl || '').trim(),
      defaultAdminId: String(req.body.defaultAdminId || '').trim(),
      defaultAdminPassword: String(req.body.defaultAdminPassword || '').trim(),
      modulesSold: Array.isArray(req.body.modulesSold) ? req.body.modulesSold : [],
      totalAmount: req.body.totalAmount,
      advancePaid: req.body.advancePaid,
      paymentMode: String(req.body.paymentMode || 'UPI / Bank Transfer').trim(),
      responsibleStaffName: String(req.body.responsibleStaffName || req.inmyStaff?.name || '').trim(),
      responsibleStaffMobile: String(req.body.responsibleStaffMobile || req.inmyStaff?.mobile || '').trim(),
      confirmationSigned: req.body.confirmationSigned,
      notes: String(req.body.notes || '').trim(),
      createdByRole: 'inmy_staff',
      createdById: req.inmyStaffId,
      createdByName: req.inmyStaff?.name || 'Staff',
      assignedStaffId: req.inmyStaffId,
    });
    const safe = record.toObject();
    delete safe.adminInfra;
    return res.status(201).json({ record: safe });
  } catch (err) {
    next(err);
  }
});

router.patch('/staff/products/:id/billing-status', requireInmyStaffAuth, async (req, res, next) => {
  try {
    const record = await ProductProjectRecord.findOne({
      _id: req.params.id,
      $or: [{ createdById: req.inmyStaffId }, { assignedStaffId: req.inmyStaffId }],
    });
    if (!record) return res.status(404).json({ message: 'Bill record not found' });
    await applyBillingStatusUpdate(record, req.body);
    const safe = record.toObject();
    delete safe.adminInfra;
    return res.json({ record: safe });
  } catch (err) {
    next(err);
  }
});

// =====================================================================
// 3. PRIVATE DIRECT PAYOUTS (Admin -> Staff hidden from Manager; Admin <-> Manager private)
// =====================================================================

router.get('/admin/private-payouts', requireAdminAuth, async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.recipientRole) filter.recipientRole = req.query.recipientRole;
    if (req.query.recipientId) filter.recipientId = req.query.recipientId;

    const payouts = await PrivateDirectPayout.find(filter).sort({ paidAt: -1 }).limit(200).lean();
    return res.json({ payouts });
  } catch (err) {
    next(err);
  }
});

router.post('/admin/private-payouts', requireAdminAuth, async (req, res, next) => {
  try {
    const recipientRole = req.body.recipientRole === 'inmy_manager' ? 'inmy_manager' : 'inmy_staff';
    const recipientId = req.body.recipientId;
    const amount = Number(req.body.amount || 0);
    if (!recipientId || amount <= 0) {
      return res.status(400).json({ message: 'Valid recipient and amount > 0 are required' });
    }

    const recipient =
      recipientRole === 'inmy_manager'
        ? await InmyManager.findById(recipientId).select('name').lean()
        : await InmyStaff.findById(recipientId).select('name').lean();

    if (!recipient) {
      return res.status(404).json({ message: 'Recipient not found' });
    }

    const receiptNumber = `PRIV-PAY-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
    const payout = await PrivateDirectPayout.create({
      receiptNumber,
      recipientRole,
      recipientId,
      recipientName: recipient.name,
      amount,
      paymentMode: String(req.body.paymentMode || 'UPI').trim(),
      referenceNo: String(req.body.referenceNo || '').trim(),
      note: String(req.body.note || '').trim(),
      paidByAdminId: req.adminId,
      paidByAdminName: req.admin?.name || 'Admin',
    });

    return res.status(201).json({ payout });
  } catch (err) {
    next(err);
  }
});

router.get('/manager/private-payouts', requireInmyManagerAuth, async (req, res, next) => {
  try {
    // Strictly ONLY this manager's own payouts from Admin — NEVER any staff payouts
    const payouts = await PrivateDirectPayout.find({
      recipientRole: 'inmy_manager',
      recipientId: req.inmyManagerId,
    })
      .sort({ paidAt: -1 })
      .lean();
    return res.json({ payouts });
  } catch (err) {
    next(err);
  }
});

router.get('/staff/private-payouts', requireInmyStaffAuth, async (req, res, next) => {
  try {
    const payouts = await PrivateDirectPayout.find({
      recipientRole: 'inmy_staff',
      recipientId: req.inmyStaffId,
    })
      .sort({ paidAt: -1 })
      .lean();
    return res.json({ payouts });
  } catch (err) {
    next(err);
  }
});

// =====================================================================
// 4. ADMIN STAFF FULL ANALYTICS & PROFILE DETAILS
// =====================================================================

router.get('/admin/staff-analytics/:staffId', requireAdminAuth, async (req, res, next) => {
  try {
    const staff = await InmyStaff.findById(req.params.staffId).select('-passwordHash').lean();
    if (!staff) return res.status(404).json({ message: 'Staff not found' });

    const todayStr = new Date().toISOString().slice(0, 10);
    const cutoff24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [attendanceLogs, shops, followups, completedProjects, payouts, privatePayouts] =
      await Promise.all([
        AttendanceLog.find({ actorRole: 'inmy_staff', actorId: staff._id })
          .sort({ loginAt: -1 })
          .limit(30)
          .lean(),
        Partner.find({ createdByInmyStaffId: staff._id })
          .select('restaurantName businessType mobile username accountStatus createdAt billingInfo')
          .sort({ createdAt: -1 })
          .lean(),
        FollowUpLead.find({ assignedStaffId: staff._id }).lean(),
        ProductProjectRecord.find({
          $or: [{ createdById: staff._id }, { assignedStaffId: staff._id }],
        })
          .sort({ createdAt: -1 })
          .lean(),
        InmyStaffPayout.find({ staffId: staff._id }).sort({ paidAt: -1 }).lean(),
        PrivateDirectPayout.find({ recipientRole: 'inmy_staff', recipientId: staff._id })
          .sort({ paidAt: -1 })
          .lean(),
      ]);

    const hasTodayLog = attendanceLogs.some((l) => l.dateKey === todayStr);
    const presentToday =
      hasTodayLog || (staff.lastLoginAt && new Date(staff.lastLoginAt) >= cutoff24h);

    const followupStats = {
      total: followups.length,
      pending: followups.filter((f) => f.status === 'PENDING').length,
      called: followups.filter((f) => f.status !== 'PENDING').length,
      converted: followups.filter((f) => f.status === 'CONVERTED').length,
    };

    const totalCommissionPaid = payouts.reduce((s, p) => s + Number(p.commissionAmount || 0), 0);
    const totalPrivatePaid = privatePayouts.reduce((s, p) => s + Number(p.amount || 0), 0);

    return res.json({
      staff,
      presentToday: Boolean(presentToday),
      attendanceLogs,
      shops,
      followupStats,
      completedProjects,
      payoutsSummary: {
        totalCommissionPaid,
        totalPrivatePaid,
        totalPaidOut: totalCommissionPaid + totalPrivatePaid,
      },
    });
  } catch (err) {
    next(err);
  }
});

// =====================================================================
// 5. DEMO URL CARDS (Admin -> Staff, Status Tracking & Client Share)
// =====================================================================

router.get('/admin/demos', requireAdminAuth, async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.staffId) filter.assignedStaffId = req.query.staffId;
    const demos = await DemoAssignment.find(filter)
      .populate('assignedStaffId', 'name mobile username photoUrl')
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ demos });
  } catch (err) {
    next(err);
  }
});

router.post('/admin/demos', requireAdminAuth, async (req, res, next) => {
  try {
    const { cardTitle, demoUrl, adminUrl, extraUrls, loginId, loginPassword, notes, assignedStaffId } =
      req.body;
    if (!cardTitle || !demoUrl || !assignedStaffId) {
      return res.status(400).json({ message: 'Card title, Demo URL, and Staff are required' });
    }

    const demo = await DemoAssignment.create({
      cardTitle: String(cardTitle).trim(),
      demoUrl: String(demoUrl).trim(),
      adminUrl: String(adminUrl || '').trim(),
      extraUrls: Array.isArray(extraUrls)
        ? extraUrls.filter((u) => u && u.url).map((u) => ({ label: String(u.label || 'URL').trim(), url: String(u.url).trim() }))
        : [],
      loginId: String(loginId || '').trim(),
      loginPassword: String(loginPassword || '').trim(),
      notes: String(notes || '').trim(),
      assignedStaffId,
      status: 'SENT',
      sentByAdminId: req.adminId,
    });
    return res.status(201).json({ demo });
  } catch (err) {
    next(err);
  }
});

router.get('/staff/demos', requireInmyStaffAuth, async (req, res, next) => {
  try {
    const demos = await DemoAssignment.find({ assignedStaffId: req.inmyStaffId })
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ demos });
  } catch (err) {
    next(err);
  }
});

router.patch('/staff/demos/:id/status', requireInmyStaffAuth, async (req, res, next) => {
  try {
    const allowed = ['VIEWED', 'ACCEPTED', 'DECLINED'];
    const nextStatus = String(req.body.status || '').toUpperCase();
    if (!allowed.includes(nextStatus)) {
      return res.status(400).json({ message: 'Invalid demo status' });
    }
    const demo = await DemoAssignment.findOneAndUpdate(
      { _id: req.params.id, assignedStaffId: req.inmyStaffId },
      { $set: { status: nextStatus, statusUpdatedAt: new Date() } },
      { new: true }
    );
    if (!demo) return res.status(404).json({ message: 'Demo card not found' });
    return res.json({ demo });
  } catch (err) {
    next(err);
  }
});

// =====================================================================
// 6. STAFF QUICK SUPPORT (Multi-Link Labeler + Comment Box)
// =====================================================================

router.get('/staff/quick-support', requireInmyStaffAuth, async (req, res, next) => {
  try {
    const items = await QuickSupportItem.find({ staffId: req.inmyStaffId })
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post('/staff/quick-support', requireInmyStaffAuth, async (req, res, next) => {
  try {
    const links = Array.isArray(req.body.links)
      ? req.body.links
          .filter((l) => l && String(l.url || '').trim())
          .map((l) => ({
            label: String(l.label || 'Link').trim(),
            url: String(l.url).trim(),
          }))
      : [];

    if (links.length === 0) {
      return res.status(400).json({ message: 'Add at least one link item' });
    }

    const item = await QuickSupportItem.create({
      staffId: req.inmyStaffId,
      title: String(req.body.title || 'Quick Support Links').trim(),
      links,
      comment: String(req.body.comment || '').trim(),
    });
    return res.status(201).json({ item });
  } catch (err) {
    next(err);
  }
});

router.delete('/staff/quick-support/:id', requireInmyStaffAuth, async (req, res, next) => {
  try {
    await QuickSupportItem.findOneAndDelete({ _id: req.params.id, staffId: req.inmyStaffId });
    return res.json({ message: 'Deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
