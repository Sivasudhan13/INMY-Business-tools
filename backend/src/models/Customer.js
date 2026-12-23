const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    customerCode: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, default: '', trim: true },
    address: { type: String, default: '', trim: true },
    dob: { type: Date, default: null },
    notes: { type: String, default: '' },
    whatsappConsent: { type: Boolean, default: true },
    totalVisits: { type: Number, default: 0 },
    totalSpent: { type: Number, default: 0 },
    outstandingBalance: { type: Number, default: 0 },
    loyaltyPoints: { type: Number, default: 0 },
    lastVisitAt: { type: Date, default: null },
  },
  { timestamps: true }
);

customerSchema.index({ partnerId: 1, mobile: 1 }, { unique: true });

module.exports = mongoose.model('Customer', customerSchema);
