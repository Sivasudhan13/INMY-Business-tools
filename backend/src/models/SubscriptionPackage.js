const mongoose = require('mongoose');

const subscriptionPackageSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    billingCycle: {
      type: String,
      enum: ['monthly', 'yearly', 'pay_per_bill'],
      default: 'monthly',
    },
    price: { type: Number, required: true, min: 0 },
    perBillFee: { type: Number, required: true, min: 0, default: 0 },
    monthlyBillLimit: { type: Number, default: 0, min: 0 },
    staffLimit: { type: Number, default: 0, min: 0 },
    durationDays: { type: Number, default: 30, min: 1 },
    isRecommended: { type: Boolean, default: false },
    allSoftwareFeatures: { type: Boolean, default: true },
    description: { type: String, default: '', trim: true },
    features: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const SubscriptionPackage = mongoose.model('SubscriptionPackage', subscriptionPackageSchema);

const DEFAULT_PACKAGES = [
  {
    key: 'BASIC',
    name: 'INMY Business Basic',
    billingCycle: 'monthly',
    price: 999,
    perBillFee: 0,
    monthlyBillLimit: 1500,
    staffLimit: 2,
    durationDays: 30,
    isRecommended: true,
    allSoftwareFeatures: true,
    description: 'Recommended starter plan with 1,500 monthly bills and 2 staff logins for 30 days.',
    features: ['1,500 Monthly Bills', '2 Staff Logins', 'All Software Features', '30 Days Validity'],
    isActive: true,
  },
  {
    key: 'PRO',
    name: 'INMY Business Pro',
    billingCycle: 'monthly',
    price: 1499,
    perBillFee: 0,
    monthlyBillLimit: 2250,
    staffLimit: 5,
    durationDays: 30,
    isRecommended: false,
    allSoftwareFeatures: true,
    description: 'Growing business plan with 2,250 monthly bills and 5 staff logins for 30 days.',
    features: ['2,250 Monthly Bills', '5 Staff Logins', 'All Software Features', '30 Days Validity'],
    isActive: true,
  },
  {
    key: 'PREMIUM',
    name: 'INMY Business Premium',
    billingCycle: 'monthly',
    price: 2499,
    perBillFee: 0,
    monthlyBillLimit: 3750,
    staffLimit: 10,
    durationDays: 30,
    isRecommended: false,
    allSoftwareFeatures: true,
    description: 'High-volume business plan with 3,750 monthly bills and 10 staff logins for 30 days.',
    features: ['3,750 Monthly Bills', '10 Staff Logins', 'All Software Features', '30 Days Validity'],
    isActive: true,
  },
];

async function ensureDefaultPackages() {
  for (const pkg of DEFAULT_PACKAGES) {
    await SubscriptionPackage.updateOne(
      { key: pkg.key },
      { $setOnInsert: pkg },
      { upsert: true }
    );
  }
  await SubscriptionPackage.updateMany(
    { key: { $in: ['PAY_PER_BILL', 'STARTER_MONTHLY', 'PRO_MONTHLY', 'STARTER_YEARLY'] } },
    { $set: { isActive: false } }
  );
}

module.exports = { SubscriptionPackage, ensureDefaultPackages, DEFAULT_PACKAGES };
