const mongoose = require('mongoose');

const platformSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    platformName: { type: String, default: 'INMY Local Restaurant Bill', trim: true },
    supportEmail: { type: String, default: 'support@inmybill.local', trim: true },
    supportPhone: { type: String, default: '+91 90000 00000', trim: true },
    defaultCurrencySymbol: { type: String, default: '₹', trim: true },
    defaultPaperWidth: { type: String, enum: ['58mm', '80mm'], default: '80mm' },
    defaultInvoicePrefix: { type: String, default: 'INMY', trim: true },
    defaultTaxRate: { type: Number, default: 0, min: 0, max: 50 },
    defaultWhatsappCountryCode: { type: String, default: '91', trim: true },
    razorpayEnabled: { type: Boolean, default: false },
    razorpayKeyId: { type: String, default: '', trim: true },
    razorpayKeySecret: { type: String, default: '', trim: true },
    infraCosts: {
      databaseCost: { type: Number, default: 0, min: 0 },
      serverCost: { type: Number, default: 0, min: 0 },
      adminServerCost: { type: Number, default: 0, min: 0 },
      backendCost: { type: Number, default: 0, min: 0 },
      hostingCost: { type: Number, default: 0, min: 0 },
    },
    percentageOptions: { type: [Number], default: [0.5, 0.8, 1] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PlatformSettings', platformSettingsSchema);
