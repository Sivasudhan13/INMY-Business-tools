const mongoose = require('mongoose');

const inmyStaffPayoutSchema = new mongoose.Schema(
  {
    staffId: { type: mongoose.Schema.Types.ObjectId, ref: 'InmyStaff', required: true, index: true },
    month: { type: String, required: true, trim: true },
    grossIncome: { type: Number, default: 0, min: 0 },
    infraCostDeducted: { type: Number, default: 0, min: 0 },
    netIncome: { type: Number, default: 0, min: 0 },
    commissionPercentage: { type: Number, default: 10, min: 0, max: 100 },
    commissionAmount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['PAID'], default: 'PAID' },
    note: { type: String, default: '', trim: true },
    paidAt: { type: Date, default: Date.now },
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('InmyStaffPayout', inmyStaffPayoutSchema);
