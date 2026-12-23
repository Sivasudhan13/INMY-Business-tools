const mongoose = require('mongoose');

const prescriptionSchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
    customerName: { type: String, required: true, trim: true },
    customerMobile: { type: String, required: true, trim: true },
    doctorName: { type: String, default: '', trim: true },
    doctorRegNumber: { type: String, default: '', trim: true },
    fileUrl: { type: String, default: '' },
    notes: { type: String, default: '' },
    status: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'REJECTED'],
      default: 'PENDING',
    },
    verifiedBy: { type: String, default: '' },
    verifiedAt: { type: Date, default: null },
    linkedSaleIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Sale' }],
    auditHistory: [
      {
        action: String,
        by: String,
        note: String,
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

prescriptionSchema.index({ partnerId: 1, createdAt: -1 });

module.exports = mongoose.model('Prescription', prescriptionSchema);
