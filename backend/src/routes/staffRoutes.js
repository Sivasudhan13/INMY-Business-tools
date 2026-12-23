const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const Staff = require('../models/Staff');
const { requirePartnerAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requirePartnerAuth);

function requireOwnerOrSettings(req, res, next) {
  if (!req.staff || req.staff.role === 'Owner' || req.staff.permissions?.settings) {
    return next();
  }
  return res.status(403).json({ message: 'Only shop owner or authorized staff can manage staff permissions.' });
}

const staffCreateSchema = z.object({
  name: z.string().trim().min(2, 'Staff name is required'),
  username: z.string().trim().min(3, 'Username must be at least 3 characters'),
  password: z.string().min(4, 'Password must be at least 4 characters'),
  role: z.enum(['Owner', 'Manager', 'Pharmacist', 'Cashier', 'Inventory Manager', 'Staff']).default('Cashier'),
  mobile: z.string().trim().optional().default(''),
  permissions: z
    .object({
      billing: z.boolean().optional(),
      inventory: z.boolean().optional(),
      prescriptionVerification: z.boolean().optional(),
      purchase: z.boolean().optional(),
      reports: z.boolean().optional(),
      customerManagement: z.boolean().optional(),
      bills: z.boolean().optional(),
      businessTools: z.boolean().optional(),
      settings: z.boolean().optional(),
    })
    .optional(),
});

router.get('/', requireOwnerOrSettings, async (req, res, next) => {
  try {
    const staffList = await Staff.find({ partnerId: req.partnerId })
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ staff: staffList });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireOwnerOrSettings, async (req, res, next) => {
  try {
    const parsed = staffCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const d = parsed.data;
    const { computeSubscriptionState } = require('./subscriptionRoutes');
    const subState = computeSubscriptionState(req.partner);
    if (subState.billingMode === 'package' && subState.staffLimit > 0) {
      const currentStaffCount = await Staff.countDocuments({ partnerId: req.partnerId });
      if (currentStaffCount >= subState.staffLimit) {
        return res.status(403).json({
          message: `Staff login limit (${subState.staffLimit}) reached for ${subState.planName}. Please upgrade to Pro or Premium for more staff logins.`,
        });
      }
    }

    const username = d.username.toLowerCase();
    const exists = await Staff.findOne({ partnerId: req.partnerId, username });
    if (exists) {
      return res.status(409).json({ message: 'Staff username already exists in this shop.' });
    }

    const passwordHash = await bcrypt.hash(d.password, 10);
    const staff = await Staff.create({
      partnerId: req.partnerId,
      name: d.name,
      username,
      passwordHash,
      role: d.role,
      mobile: d.mobile,
      isActive: true,
      permissions: {
        billing: d.permissions?.billing ?? true,
        inventory: d.permissions?.inventory ?? false,
        prescriptionVerification: d.permissions?.prescriptionVerification ?? false,
        purchase: d.permissions?.purchase ?? false,
        reports: d.permissions?.reports ?? false,
        customerManagement: d.permissions?.customerManagement ?? true,
        bills: d.permissions?.bills ?? true,
        businessTools: d.permissions?.businessTools ?? false,
        settings: d.permissions?.settings ?? false,
      },
    });

    const out = staff.toObject();
    delete out.passwordHash;
    return res.status(201).json({ staff: out });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireOwnerOrSettings, async (req, res, next) => {
  try {
    const staff = await Staff.findOne({ _id: req.params.id, partnerId: req.partnerId });
    if (!staff) return res.status(404).json({ message: 'Staff account not found' });

    const { name, role, mobile, isActive, permissions, password } = req.body;
    if (name !== undefined) staff.name = String(name).trim();
    if (role !== undefined) staff.role = role;
    if (mobile !== undefined) staff.mobile = String(mobile).trim();
    if (isActive !== undefined) staff.isActive = Boolean(isActive);
    if (permissions && typeof permissions === 'object') {
      staff.permissions = { ...staff.permissions.toObject(), ...permissions };
    }
    if (password && String(password).length >= 4) {
      staff.passwordHash = await bcrypt.hash(String(password), 10);
    }

    await staff.save();
    const out = staff.toObject();
    delete out.passwordHash;
    return res.json({ staff: out });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireOwnerOrSettings, async (req, res, next) => {
  try {
    await Staff.findOneAndDelete({ _id: req.params.id, partnerId: req.partnerId });
    return res.json({ message: 'Staff account deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
