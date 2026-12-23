const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    saleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sale', default: null },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
    amount: { type: Number, required: true, min: 0 },
    method: { type: String, enum: ['CASH', 'UPI', 'CARD', 'OTHER'], default: 'CASH' },
    reference: { type: String, default: '' },
    note: { type: String, default: '' },
  },
  { timestamps: true }
);

paymentSchema.index({ partnerId: 1, createdAt: -1 });

module.exports = mongoose.model('Payment', paymentSchema);
