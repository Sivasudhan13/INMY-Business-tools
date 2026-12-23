const mongoose = require('mongoose');

const stockTransactionSchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    productName: { type: String, required: true },
    type: {
      type: String,
      enum: ['INITIAL', 'RESTOCK', 'ADJUSTMENT', 'SALE'],
      required: true,
    },
    quantityChange: { type: Number, required: true },
    previousStock: { type: Number, required: true },
    newStock: { type: Number, required: true },
    referenceInvoiceNumber: { type: String, default: '' },
    note: { type: String, default: '' },
  },
  { timestamps: true }
);

stockTransactionSchema.index({ partnerId: 1, createdAt: -1 });

module.exports = mongoose.model('StockTransaction', stockTransactionSchema);
