const mongoose = require('mongoose');

const billItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
    name: { type: String, required: true },
    category: { type: String, default: '' },
    unit: { type: String, default: 'pcs' },
    mrp: { type: Number, default: 0 },
    gstRate: { type: Number, default: 0 },
    warranty: { type: String, default: '' },
    size: { type: String, default: '' },
    color: { type: String, default: '' },
    imeiOrSerial: { type: String, default: '' },
    purity: { type: String, default: '' },
    weightGrams: { type: Number, default: 0 },
    makingCharge: { type: Number, default: 0 },
    batchNo: { type: String, default: '' },
    vehicleModel: { type: String, default: '' },
    measurementNote: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const billSchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    invoiceNumber: { type: String, required: true, trim: true },
    idempotencyKey: { type: String, default: undefined },
    customerName: { type: String, default: '', trim: true },
    customerMobile: { type: String, required: true, trim: true },
    tableNumber: { type: String, default: '', trim: true },
    jobDetails: { type: String, default: '', trim: true },
    items: {
      type: [billItemSchema],
      validate: [(v) => Array.isArray(v) && v.length > 0, 'At least one item is required'],
    },
    subtotal: { type: Number, required: true, min: 0 },
    discountType: { type: String, enum: ['flat', 'percent'], default: 'flat' },
    discountValue: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    taxRate: { type: Number, default: 0, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    platformFee: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    balanceAmount: { type: Number, default: 0, min: 0 },
    paymentMethod: { type: String, enum: ['CASH', 'UPI', 'CARD', 'OTHER'], default: 'CASH' },
    whatsappSharedCount: { type: Number, default: 0 },
    printedCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

billSchema.index({ partnerId: 1, invoiceNumber: 1 }, { unique: true });
billSchema.index({ partnerId: 1, createdAt: -1 });
billSchema.index({ partnerId: 1, customerMobile: 1 });
billSchema.index(
  { partnerId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

module.exports = mongoose.model('Bill', billSchema);
