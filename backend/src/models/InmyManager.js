const mongoose = require('mongoose');

const inmyManagerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    roleTitle: { type: String, default: 'INMY Manager', trim: true },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, default: '', lowercase: true, trim: true },
    photoUrl: { type: String, default: '' },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    commissionPercentage: { type: Number, default: 10, min: 0, max: 100 },
    permissions: {
      manageStaff: { type: Boolean, default: true },
      createStaff: { type: Boolean, default: true },
      manageStores: { type: Boolean, default: true },
      viewFullFinancials: { type: Boolean, default: true },
      viewServerCosts: { type: Boolean, default: true },
      handleSupportEscalations: { type: Boolean, default: true },
      payStaffCommission: { type: Boolean, default: true },
    },
    isActive: { type: Boolean, default: true },
    totalPaidOut: { type: Number, default: 0, min: 0 },
    lastLoginAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('InmyManager', inmyManagerSchema);
