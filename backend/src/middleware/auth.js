const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const Partner = require('../models/Partner');
const Staff = require('../models/Staff');
const InmyStaff = require('../models/InmyStaff');
const InmyManager = require('../models/InmyManager');

function getJwtSecret() {
  return process.env.JWT_SECRET || 'inmy_local_dev_jwt_secret_key_2026_change_in_prod';
}

function signToken(payload) {
  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

async function requirePartnerAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    if (!['partner', 'staff'].includes(decoded.role) || !decoded.id) {
      return res.status(403).json({ message: 'Partner access required' });
    }

    let partner = null;
    let staff = null;

    if (decoded.role === 'staff') {
      staff = await Staff.findById(decoded.id).select('-passwordHash');
      if (!staff || !staff.isActive) {
        return res.status(401).json({ message: 'Staff account is inactive or not found' });
      }
      partner = await Partner.findById(staff.partnerId).select('-passwordHash');
    } else {
      partner = await Partner.findById(decoded.id).select('-passwordHash');
    }

    if (!partner) {
      return res.status(401).json({ message: 'Partner account not found' });
    }
    if (!partner.isActive || partner.accountStatus !== 'active') {
      return res.status(403).json({
        message: `Partner account is ${partner.accountStatus || 'deactivated'}. Contact admin.`,
      });
    }

    req.partner = partner;
    req.partnerId = partner._id;
    req.staff = staff;
    req.actorRole = staff ? 'staff' : 'partner';
    req.actorId = staff ? staff._id : partner._id;
    req.actorName = staff ? `${staff.name} (${staff.role})` : partner.ownerName;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

function requireBusinessType(expectedType) {
  return (req, res, next) => {
    const actual = req.partner?.businessType || 'restaurant';
    const allowed = Array.isArray(expectedType) ? expectedType : [expectedType];
    if (!allowed.includes(actual)) {
      return res.status(403).json({
        message: `This endpoint is restricted to ${allowed.join(' or ')} partners.`,
      });
    }
    next();
  };
}

function requireStaffPermission(permissionKey) {
  return (req, res, next) => {
    if (!req.staff) return next(); // Partner owner has full access
    if (req.staff.role === 'Owner') return next();
    if (req.staff.permissions && req.staff.permissions[permissionKey]) {
      return next();
    }
    return res.status(403).json({
      message: `Permission denied: ${permissionKey} access required.`,
    });
  };
}

async function requireAdminAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    if (decoded.role !== 'admin' || !decoded.id) {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const admin = await Admin.findById(decoded.id).select('-passwordHash');
    if (!admin) {
      return res.status(401).json({ message: 'Admin account not found' });
    }

    req.admin = admin;
    req.adminId = admin._id;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

async function requireInmyStaffAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    if (decoded.role !== 'inmy_staff' || !decoded.id) {
      return res.status(403).json({ message: 'INMY Staff access required' });
    }

    const inmyStaff = await InmyStaff.findById(decoded.id).select('-passwordHash');
    if (!inmyStaff || !inmyStaff.isActive) {
      return res.status(401).json({ message: 'INMY Staff account is inactive or not found' });
    }

    req.inmyStaff = inmyStaff;
    req.inmyStaffId = inmyStaff._id;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

async function requireInmyManagerAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    if (decoded.role !== 'inmy_manager' || !decoded.id) {
      return res.status(403).json({ message: 'INMY Manager access required' });
    }

    const inmyManager = await InmyManager.findById(decoded.id).select('-passwordHash');
    if (!inmyManager || !inmyManager.isActive) {
      return res.status(401).json({ message: 'INMY Manager account is inactive or not found' });
    }

    req.inmyManager = inmyManager;
    req.inmyManagerId = inmyManager._id;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

module.exports = {
  signToken,
  requirePartnerAuth,
  requireBusinessType,
  requireStaffPermission,
  requireAdminAuth,
  requireInmyStaffAuth,
  requireInmyManagerAuth,
};
