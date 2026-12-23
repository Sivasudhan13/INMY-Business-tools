const mongoose = require('mongoose');

const inventoryTransactionSchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    medicineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true, index: true },
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'MedicineBatch', default: null },
    medicineName: { type: String, required: true },
    batchNumber: { type: String, default: '' },
    type: {
      type: String,
      enum: [
        'INITIAL',
        'PURCHASE',
        'SALE',
        'SALES_RETURN',
        'PURCHASE_RETURN',
        'ADJUSTMENT',
        'DAMAGED',
        'TRANSFER',
        'EXPIRY_ISOLATION',
      ],
      required: true,
    },
    quantityChange: { type: Number, required: true },
    previousStock: { type: Number, required: true },
    newStock: { type: Number, required: true },
    referenceNumber: { type: String, default: '' },
    note: { type: String, default: '' },
    performedBy: { type: String, default: 'Partner' },
  },
  { timestamps: true }
);

inventoryTransactionSchema.index({ partnerId: 1, createdAt: -1 });

module.exports = mongoose.model('InventoryTransaction', inventoryTransactionSchema);
