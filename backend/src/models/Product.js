const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true, default: 'Food' },
    price: { type: Number, required: true, min: 0 },
    mrp: { type: Number, default: 0, min: 0 },
    gstRate: { type: Number, default: 0, min: 0, max: 28 },
    unit: { type: String, default: 'pcs', trim: true },
    barcode: { type: String, default: '', trim: true },
    sku: { type: String, default: '', trim: true },
    warranty: { type: String, default: '', trim: true },
    size: { type: String, default: '', trim: true },
    color: { type: String, default: '', trim: true },
    imeiOrSerial: { type: String, default: '', trim: true },
    purity: { type: String, default: '', trim: true },
    weightGrams: { type: Number, default: 0, min: 0 },
    makingCharge: { type: Number, default: 0, min: 0 },
    wholesalePrice: { type: Number, default: 0, min: 0 },
    wastageUnits: { type: Number, default: 0, min: 0 },
    staffCommissionPct: { type: Number, default: 0, min: 0, max: 100 },
    batchNo: { type: String, default: '', trim: true },
    expiryDate: { type: Date, default: null },
    vehicleModel: { type: String, default: '', trim: true },
    measurementNote: { type: String, default: '', trim: true },
    amcMonths: { type: Number, default: 0, min: 0 },
    depositAmount: { type: Number, default: 0, min: 0 },
    stock: { type: Number, required: true, min: 0, default: 0 },
    lowStockThreshold: { type: Number, required: true, min: 0, default: 5 },
    imageUrl: { type: String, default: '' },
    isAvailable: { type: Boolean, default: true },
    showInMenu: { type: Boolean, default: true },
    description: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

productSchema.index({ partnerId: 1, name: 1 });
productSchema.index({ partnerId: 1, category: 1 });

module.exports = mongoose.model('Product', productSchema);
