const mongoose = require('mongoose');

const medicineSchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    name: { type: String, required: true, trim: true },
    genericName: { type: String, default: '', trim: true },
    brandName: { type: String, default: '', trim: true },
    category: {
      type: String,
      required: true,
      trim: true,
      default: 'Tablets',
    },
    manufacturer: { type: String, default: '', trim: true },
    composition: { type: String, default: '', trim: true },
    strength: { type: String, default: '', trim: true },
    dosageForm: { type: String, default: '', trim: true },
    packSize: { type: String, default: '', trim: true },
    barcode: { type: String, default: '', trim: true, index: true },
    hsnCode: { type: String, default: '', trim: true },
    gstRate: { type: Number, default: 12, min: 0, max: 28 },
    purchasePrice: { type: Number, default: 0, min: 0 },
    mrp: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    reorderLevel: { type: Number, default: 10, min: 0 },
    prescriptionRequired: { type: Boolean, default: false },
    scheduleType: {
      type: String,
      enum: ['NONE', 'H', 'H1', 'X'],
      default: 'NONE',
    },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true }
);

medicineSchema.index({ partnerId: 1, name: 1 });
medicineSchema.index({ partnerId: 1, barcode: 1 });

module.exports = mongoose.model('Medicine', medicineSchema);
