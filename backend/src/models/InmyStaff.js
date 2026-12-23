const mongoose = require('mongoose');

const inmyStaffSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, default: '', lowercase: true, trim: true },
    photoUrl: { type: String, default: '' },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    commissionPercentage: { type: Number, default: 10, min: 0, max: 100 },
    permissions: {
      createPartner: { type: Boolean, default: true },
      managePartner: { type: Boolean, default: true },
      viewEarnings: { type: Boolean, default: true },
    },
    isActive: { type: Boolean, default: true },
    totalPaidOut: { type: Number, default: 0, min: 0 },
    lastLoginAt: { type: Date, default: null },
    managerId: { type: mongoose.Schema.Types.ObjectId, ref: 'InmyManager', default: null, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('InmyStaff', inmyStaffSchema);
