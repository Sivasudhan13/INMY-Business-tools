const mongoose = require('mongoose');

const medicineBatchSchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    medicineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true, index: true },
    medicineName: { type: String, required: true, trim: true },
    batchNumber: { type: String, required: true, trim: true },
    manufacturingDate: { type: Date, default: null },
    expiryDate: { type: Date, required: true, index: true },
    purchaseQuantity: { type: Number, required: true, min: 0 },
    availableQuantity: { type: Number, required: true, min: 0 },
    purchasePrice: { type: Number, required: true, min: 0 },
    mrp: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', default: null },
    supplierName: { type: String, default: '' },
    purchaseInvoiceNumber: { type: String, default: '', trim: true },
    isBlocked: { type: Boolean, default: false },
    blockReason: { type: String, default: '' },
  },
  { timestamps: true }
);

medicineBatchSchema.index({ partnerId: 1, medicineId: 1, expiryDate: 1 });

module.exports = mongoose.model('MedicineBatch', medicineBatchSchema);
