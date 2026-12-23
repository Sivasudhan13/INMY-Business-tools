const mongoose = require('mongoose');

const purchaseSchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true },
    supplierName: { type: String, required: true },
    invoiceNumber: { type: String, required: true, trim: true },
    purchaseDate: { type: Date, default: Date.now },
    subtotal: { type: Number, required: true, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    gstAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ['CONFIRMED', 'PARTIAL_RETURN', 'RETURNED'], default: 'CONFIRMED' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

purchaseSchema.index({ partnerId: 1, createdAt: -1 });

module.exports = mongoose.model('Purchase', purchaseSchema);
