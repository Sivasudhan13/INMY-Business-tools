const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const Admin = require('../models/Admin');
const Partner = require('../models/Partner');
const Staff = require('../models/Staff');
const InmyStaff = require('../models/InmyStaff');
const InmyManager = require('../models/InmyManager');
const AttendanceLog = require('../models/AttendanceLog');
const { signToken, requireAdminAuth, requirePartnerAuth, requireInmyStaffAuth, requireInmyManagerAuth } = require('../middleware/auth');
const { recordAuditLog } = require('../utils/auditLogger');
const { ALL_BUSINESS_TYPES } = require('../config/businessTypes');

const router = express.Router();

const partnerLoginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
});

const partnerRegisterSchema = z.object({
  businessType: z.enum(ALL_BUSINESS_TYPES),
  restaurantName: z.string().trim().min(2, 'Business / Shop name is required'),
  ownerName: z.string().trim().min(2, 'Owner name is required'),
  mobile: z.string().trim().min(6, 'Mobile number is required'),
  email: z.string().trim().email('Valid email is required'),
  address: z.string().trim().min(3, 'Shop address is required'),
  gstin: z.string().trim().optional().default(''),
  serviceType: z.string().trim().optional().default(''),
  fssaiNumber: z.string().trim().optional().default(''),
  pharmacyLicenseNumber: z.string().trim().optional().default(''),
  registeredPharmacistName: z.string().trim().optional().default(''),
  username: z.string().trim().min(3, 'Username must be at least 3 characters'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

// Partner Self-Registration (for INMY Business Mobile App & Web)
router.post('/partner/register', async (req, res, next) => {
  try {
    const parsed = partnerRegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const d = parsed.data;
    const username = d.username.toLowerCase();
    const existing = await Partner.findOne({ username });
    if (existing) {
      return res.status(409).json({ message: 'Username already taken. Please choose another.' });
    }

    const passwordHash = await bcrypt.hash(d.password, 10);
    const isMedical = d.businessType === 'medical';

    const partner = await Partner.create({
      businessType: d.businessType,
      restaurantName: d.restaurantName,
      serviceType: d.serviceType,
      ownerName: d.ownerName,
      mobile: d.mobile,
      email: d.email.toLowerCase(),
      address: d.address,
      gstin: d.gstin,
      username,
      passwordHash,
      isActive: true,
      accountStatus: 'active',
      assignedModules: {
        restaurantBilling: !isMedical,
        restaurantInventory: !isMedical,
        menuManagement: d.businessType === 'restaurant',
        medicalPos: isMedical,
        medicineInventory: isMedical,
        batchManagement: isMedical,
        expiryManagement: isMedical,
        crm: true,
        supplierManagement: isMedical,
      },
      restaurantDetails: {
        fssaiNumber: d.fssaiNumber || '',
      },
      medicalDetails: {
        pharmacyLicenseNumber: d.pharmacyLicenseNumber || '',
        registeredPharmacistName: d.registeredPharmacistName || '',
      },
      lastLoginAt: new Date(),
    });

    await recordAuditLog({
      actorRole: 'partner',
      actorId: partner._id,
      actorName: partner.ownerName,
      partnerId: partner._id,
      businessType: partner.businessType,
      action: 'PARTNER_REGISTER',
      entityType: 'Partner',
      entityId: partner._id,
    });

    const token = signToken({
      id: partner._id.toString(),
      role: 'partner',
      businessType: partner.businessType,
    });
    const partnerData = partner.toObject();
    delete partnerData.passwordHash;

    return res.status(201).json({ token, partner: partnerData, staff: null });
  } catch (err) {
    next(err);
  }
});

const staffLoginSchema = z.object({
  partnerUsername: z.string().trim().min(1, 'Pharmacy username is required'),
  username: z.string().trim().min(1, 'Staff username is required'),
  password: z.string().min(1, 'Password is required'),
});

const adminLoginSchema = z.object({
  identifier: z.string().trim().min(1, 'Username or email is required'),
  password: z.string().min(1, 'Password is required'),
});

// Partner Login (Restaurant or Medical)
router.post('/partner/login', async (req, res, next) => {
  try {
    const parsed = partnerLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const username = parsed.data.username.toLowerCase();
    const partner = await Partner.findOne({ username });
    if (!partner) {
      return res.status(401).json({ message: 'Invalid username or password' });
    }
    if (!partner.isActive || partner.accountStatus !== 'active') {
      return res.status(403).json({
        message: `Your partner account is ${partner.accountStatus || 'deactivated'}. Please contact admin.`,
      });
    }

    const isMatch = await bcrypt.compare(parsed.data.password, partner.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid username or password' });
    }

    partner.lastLoginAt = new Date();
    await partner.save();

    await recordAuditLog({
      actorRole: 'partner',
      actorId: partner._id,
      actorName: partner.ownerName,
      partnerId: partner._id,
      businessType: partner.businessType,
      action: 'PARTNER_LOGIN',
      entityType: 'Partner',
      entityId: partner._id,
    });

    const token = signToken({
      id: partner._id.toString(),
      role: 'partner',
      businessType: partner.businessType,
    });
    const { computeSubscriptionState } = require('./subscriptionRoutes');
    const partnerData = partner.toObject();
    delete partnerData.passwordHash;
    partnerData.subscriptionState = computeSubscriptionState(partner);

    return res.json({ token, partner: partnerData, staff: null });
  } catch (err) {
    next(err);
  }
});

// Partner Staff Login (All Business Types)
router.post('/staff/login', async (req, res, next) => {
  try {
    const parsed = staffLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const partner = await Partner.findOne({
      username: parsed.data.partnerUsername.toLowerCase(),
    });
    if (!partner || !partner.isActive || partner.accountStatus !== 'active') {
      return res.status(401).json({ message: 'Invalid shop username or account inactive' });
    }

    const staff = await Staff.findOne({
      partnerId: partner._id,
      username: parsed.data.username.toLowerCase(),
    });
    if (!staff || !staff.isActive) {
      return res.status(401).json({ message: 'Invalid staff credentials or account inactive' });
    }

    const isMatch = await bcrypt.compare(parsed.data.password, staff.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid staff credentials' });
    }

    await recordAuditLog({
      actorRole: 'staff',
      actorId: staff._id,
      actorName: `${staff.name} (${staff.role})`,
      partnerId: partner._id,
      businessType: partner.businessType,
      action: 'STAFF_LOGIN',
      entityType: 'Staff',
      entityId: staff._id,
    });

    const token = signToken({
      id: staff._id.toString(),
      role: 'staff',
      partnerId: partner._id.toString(),
      businessType: partner.businessType,
    });

    const { computeSubscriptionState } = require('./subscriptionRoutes');
    const partnerData = partner.toObject();
    delete partnerData.passwordHash;
    partnerData.subscriptionState = computeSubscriptionState(partner);
    const staffData = staff.toObject();
    delete staffData.passwordHash;

    return res.json({ token, partner: partnerData, staff: staffData });
  } catch (err) {
    next(err);
  }
});

router.get('/partner/me', requirePartnerAuth, async (req, res) => {
  const { computeSubscriptionState } = require('./subscriptionRoutes');
  const partnerData = req.partner?.toObject ? req.partner.toObject() : { ...req.partner };
  delete partnerData.passwordHash;
  partnerData.subscriptionState = computeSubscriptionState(req.partner);
  return res.json({ partner: partnerData, staff: req.staff || null });
});

// Admin Login (email or username)
router.post('/admin/login', async (req, res, next) => {
  try {
    const parsed = adminLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const identifier = parsed.data.identifier.toLowerCase();
    const admin = await Admin.findOne({
      $or: [{ username: identifier }, { email: identifier }],
    });
    if (!admin) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(parsed.data.password, admin.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    await recordAuditLog({
      actorRole: 'admin',
      actorId: admin._id,
      actorName: admin.name,
      businessType: 'platform',
      action: 'ADMIN_LOGIN',
      entityType: 'Admin',
      entityId: admin._id,
    });

    const token = signToken({ id: admin._id.toString(), role: 'admin' });
    const adminData = admin.toObject();
    delete adminData.passwordHash;

    return res.json({ token, admin: adminData });
  } catch (err) {
    next(err);
  }
});

router.get('/admin/me', requireAdminAuth, async (req, res) => {
  return res.json({ admin: req.admin });
});

// INMY Staff Login
router.post('/inmy-staff/login', async (req, res, next) => {
  try {
    const schema = z.object({
      identifier: z.string().trim().min(1, 'Username or mobile is required'),
      password: z.string().min(1, 'Password is required'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const identifier = parsed.data.identifier.toLowerCase();
    const staff = await InmyStaff.findOne({
      $or: [{ username: identifier }, { mobile: parsed.data.identifier.trim() }],
    });
    if (!staff) {
      return res.status(401).json({ message: 'Invalid username or password' });
    }
    if (!staff.isActive) {
      return res.status(403).json({ message: 'Your INMY Staff account is deactivated. Contact Admin.' });
    }

    const ok = await bcrypt.compare(parsed.data.password, staff.passwordHash);
    if (!ok) {
      return res.status(401).json({ message: 'Invalid username or password' });
    }

    const now = new Date();
    staff.lastLoginAt = now;
    await staff.save();

    const todayKey = now.toISOString().slice(0, 10);
    await AttendanceLog.updateOne(
      { personRole: 'inmy_staff', personId: staff._id, date: todayKey },
      { $set: { lastLoginAt: now, status: 'PRESENT' }, $setOnInsert: { firstLoginAt: now } },
      { upsert: true }
    );

    const token = signToken({ id: staff._id.toString(), role: 'inmy_staff' });
    const staffData = staff.toObject();
    delete staffData.passwordHash;
    return res.json({ token, inmyStaff: staffData });
  } catch (err) {
    next(err);
  }
});

router.get('/inmy-staff/me', requireInmyStaffAuth, async (req, res) => {
  return res.json({ inmyStaff: req.inmyStaff });
});

// INMY Manager Login
router.post('/inmy-manager/login', async (req, res, next) => {
  try {
    const schema = z.object({
      identifier: z.string().trim().min(1, 'Username or mobile is required'),
      password: z.string().min(1, 'Password is required'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const identifier = parsed.data.identifier.toLowerCase();
    const manager = await InmyManager.findOne({
      $or: [{ username: identifier }, { mobile: parsed.data.identifier.trim() }],
    });
    if (!manager) {
      return res.status(401).json({ message: 'Invalid username or password' });
    }
    if (!manager.isActive) {
      return res.status(403).json({ message: 'Your INMY Manager account is deactivated. Contact Admin.' });
    }

    const ok = await bcrypt.compare(parsed.data.password, manager.passwordHash);
    if (!ok) {
      return res.status(401).json({ message: 'Invalid username or password' });
    }

    const now = new Date();
    manager.lastLoginAt = now;
    await manager.save();

    const todayKey = now.toISOString().slice(0, 10);
    await AttendanceLog.updateOne(
      { personRole: 'inmy_manager', personId: manager._id, date: todayKey },
      { $set: { lastLoginAt: now, status: 'PRESENT' }, $setOnInsert: { firstLoginAt: now } },
      { upsert: true }
    );

    const token = signToken({ id: manager._id.toString(), role: 'inmy_manager' });
    const managerData = manager.toObject();
    delete managerData.passwordHash;
    return res.json({ token, inmyManager: managerData });
  } catch (err) {
    next(err);
  }
});

router.get('/inmy-manager/me', requireInmyManagerAuth, async (req, res) => {
  return res.json({ inmyManager: req.inmyManager });
});

// Internal Demo Portal Showcase Login (Only for authenticated Admin, INMY Manager, or INMY Staff)
router.post('/demo-portal-login', async (req, res, next) => {
  try {
    const jwt = require('jsonwebtoken');
    const authHeader = req.headers.authorization || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!bearer) return res.status(401).json({ message: 'Internal portal authentication required' });

    let decoded;
    try {
      decoded = jwt.verify(
        bearer,
        process.env.JWT_SECRET || 'inmy_local_dev_jwt_secret_key_2026_change_in_prod'
      );
    } catch {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }
    if (!['admin', 'inmy_manager', 'inmy_staff'].includes(decoded.role)) {
      return res.status(403).json({ message: 'Only Admin, INMY Manager, or INMY Staff can open demo portals.' });
    }

    const businessType = ALL_BUSINESS_TYPES.includes(req.body.businessType)
      ? req.body.businessType
      : 'restaurant';

    let partner = await Partner.findOne({ businessType, isDemoShowcase: true });
    if (!partner) {
      const username = `demo_showcase_${businessType}`;
      partner = await Partner.findOne({ username });
      if (!partner) {
        const { getDefaultModulesForType, DEFAULT_RESTAURANT_CATEGORIES } = require('../config/businessTypes');
        const Category = require('../models/Category');
        const Product = require('../models/Product');
        const Pharmacy = require('../models/Pharmacy');
        const passwordHash = await bcrypt.hash(`DemoShowcase#${Date.now()}`, 10);
        const businessToolsPinHash = await bcrypt.hash('1234', 10);
        const pretty = businessType.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

        partner = await Partner.create({
          businessType,
          restaurantName: `INMY ${pretty} (Demo)`,
          ownerName: 'Customer Demo Showcase',
          mobile: '9999999999',
          email: `${username}@inmy.demo`,
          address: 'Demo Showcase Branch',
          username,
          passwordHash,
          businessToolsPinHash,
          isActive: true,
          isDemoShowcase: true,
          accountStatus: 'active',
          assignedModules: getDefaultModulesForType(businessType),
          subscription: {
            billingMode: 'package',
            planKey: 'DEMO_SHOWCASE',
            planName: 'Customer Demo Showcase (Free)',
            billingCycle: 'monthly',
            planPrice: 0,
            perBillFee: 0,
            monthlyBillLimit: 0,
            staffLimit: 0,
            paymentRequired: false,
            status: 'ACTIVE',
            currentPeriodEnd: new Date(Date.now() + 3650 * 24 * 60 * 60 * 1000),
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
          });
        } else {
          await Category.insertMany(
            DEFAULT_RESTAURANT_CATEGORIES.slice(0, 3).map((name, idx) => ({
              partnerId: partner._id,
              name,
              sortOrder: idx,
              isActive: true,
            }))
          );
          await Product.insertMany([
            {
              partnerId: partner._id,
              name: `${pretty} Sample Item 1`,
              category: 'General',
              price: 199,
              mrp: 249,
              stock: 50,
              isAvailable: true,
              showInMenu: true,
            },
            {
              partnerId: partner._id,
              name: `${pretty} Sample Item 2`,
              category: 'General',
              price: 499,
              mrp: 599,
              stock: 50,
              isAvailable: true,
              showInMenu: true,
            },
          ]);
        }
      } else if (!partner.isDemoShowcase) {
        partner.isDemoShowcase = true;
        await partner.save();
      }
    }

    const { computeSubscriptionState } = require('./subscriptionRoutes');
    const token = signToken({
      id: partner._id.toString(),
      role: 'partner',
      businessType: partner.businessType,
      isDemoShowcase: true,
    });
    const partnerData = partner.toObject();
    delete partnerData.passwordHash;
    delete partnerData.businessToolsPinHash;
    partnerData.subscriptionState = computeSubscriptionState(partner);

    return res.json({ token, partner: partnerData });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
