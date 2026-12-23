const mongoose = require('mongoose');

const salesReturnSchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    saleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sale', required: true },
    invoiceNumber: { type: String, required: true },
    creditNoteNumber: { type: String, required: true },
    items: [
      {
        medicineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true },
        batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'MedicineBatch', required: true },
        medicineName: String,
        batchNumber: String,
        quantity: Number,
        sellingPrice: Number,
        lineTotal: Number,
      },
    ],
    totalRefund: { type: Number, required: true, min: 0 },
    reason: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SalesReturn', salesReturnSchema);
