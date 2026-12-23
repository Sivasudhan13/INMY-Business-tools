const mongoose = require('mongoose');

const staffSchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    name: { type: String, required: true, trim: true },
    username: { type: String, required: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['Owner', 'Manager', 'Pharmacist', 'Cashier', 'Inventory Manager', 'Staff'],
      default: 'Cashier',
    },
    pharmacistRegNo: { type: String, default: '', trim: true },
    mobile: { type: String, default: '', trim: true },
    isActive: { type: Boolean, default: true },
    permissions: {
      billing: { type: Boolean, default: true },
      inventory: { type: Boolean, default: false },
      prescriptionVerification: { type: Boolean, default: false },
      purchase: { type: Boolean, default: false },
      reports: { type: Boolean, default: false },
      customerManagement: { type: Boolean, default: true },
      bills: { type: Boolean, default: true },
      businessTools: { type: Boolean, default: false },
      settings: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

staffSchema.index({ partnerId: 1, username: 1 }, { unique: true });

module.exports = mongoose.model('Staff', staffSchema);
