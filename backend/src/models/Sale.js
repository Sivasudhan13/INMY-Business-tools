const mongoose = require('mongoose');

const saleSchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    invoiceNumber: { type: String, required: true, trim: true },
    idempotencyKey: { type: String, default: undefined },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
    customerName: { type: String, default: 'Walk-in Customer', trim: true },
    customerMobile: { type: String, required: true, trim: true },
    prescriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Prescription', default: null },
    subtotal: { type: Number, required: true, min: 0 },
    discountType: { type: String, enum: ['flat', 'percent'], default: 'flat' },
    discountValue: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    gstTotal: { type: Number, default: 0, min: 0 },
    platformFee: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, required: true, min: 0 },
    balanceAmount: { type: Number, default: 0, min: 0 },
    paymentMethod: { type: String, enum: ['CASH', 'UPI', 'CARD', 'OTHER'], default: 'CASH' },
    status: { type: String, enum: ['COMPLETED', 'PARTIAL_RETURN', 'RETURNED'], default: 'COMPLETED' },
    createdByName: { type: String, default: 'Partner' },
    whatsappSharedCount: { type: Number, default: 0 },
    printedCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

saleSchema.index({ partnerId: 1, invoiceNumber: 1 }, { unique: true });
saleSchema.index({ partnerId: 1, createdAt: -1 });
saleSchema.index(
  { partnerId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

module.exports = mongoose.model('Sale', saleSchema);
