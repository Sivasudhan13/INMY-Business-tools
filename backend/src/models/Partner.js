const mongoose = require('mongoose');
const { ALL_BUSINESS_TYPES } = require('../config/businessTypes');

const partnerSchema = new mongoose.Schema(
  {
    businessType: {
      type: String,
      enum: ALL_BUSINESS_TYPES,
      default: 'restaurant',
      required: true,
      index: true,
    },
    restaurantName: { type: String, required: true, trim: true },
    serviceType: { type: String, default: '', trim: true },
    logoUrl: { type: String, default: '' },
    termsAndConditions: { type: String, default: '', trim: true },
    ownerName: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    address: { type: String, required: true, trim: true },
    gstin: { type: String, default: '', trim: true },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    businessToolsPinHash: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
    isDemoShowcase: { type: Boolean, default: false },
    accountStatus: {
      type: String,
      enum: ['active', 'inactive', 'suspended'],
      default: 'active',
    },
    lastLoginAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
    createdByInmyStaffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InmyStaff',
      default: null,
      index: true,
    },
    supportIssues: [
      {
        title: { type: String, required: true, trim: true },
        description: { type: String, default: '', trim: true },
        status: { type: String, enum: ['OPEN', 'RESOLVED'], default: 'OPEN' },
        reportedAt: { type: Date, default: Date.now },
        resolvedAt: { type: Date, default: null },
        resolvedByStaffName: { type: String, default: '' },
      },
    ],
    assignedModules: {
      restaurantBilling: { type: Boolean, default: true },
      restaurantInventory: { type: Boolean, default: true },
      menuManagement: { type: Boolean, default: true },
      medicalPos: { type: Boolean, default: false },
      medicineInventory: { type: Boolean, default: false },
      batchManagement: { type: Boolean, default: false },
      expiryManagement: { type: Boolean, default: false },
      crm: { type: Boolean, default: false },
      supplierManagement: { type: Boolean, default: false },
    },
    restaurantDetails: {
      fssaiNumber: { type: String, default: '', trim: true },
      foodRegistrationDetails: { type: String, default: '', trim: true },
    },
    medicalDetails: {
      pharmacyLicenseNumber: { type: String, default: '', trim: true },
      registeredPharmacistName: { type: String, default: '', trim: true },
      pharmacistRegistrationNumber: { type: String, default: '', trim: true },
      licenseValidUntil: { type: Date, default: null },
      businessRegistrationDetails: { type: String, default: '', trim: true },
    },
    settings: {
      currencySymbol: { type: String, default: '₹', trim: true },
      paperWidth: { type: String, enum: ['58mm', '80mm', 'A4'], default: '80mm' },
      invoicePrefix: { type: String, default: 'INV', trim: true },
      receiptHeader: { type: String, default: 'Thank you for your business!', trim: true },
      receiptFooter: { type: String, default: 'Visit Again!', trim: true },
      whatsappCountryCode: { type: String, default: '91', trim: true },
      taxRate: { type: Number, default: 0, min: 0, max: 50 },
    },
    biTargets: {
      monthlyRevenueTarget: { type: Number, default: 100000, min: 0 },
      monthlyExpenseBudget: { type: Number, default: 40000, min: 0 },
    },
    subscription: {
      billingMode: {
        type: String,
        enum: ['package', 'percentage', 'per_bill'],
        default: 'package',
      },
      feePayer: {
        type: String,
        enum: ['partner', 'customer'],
        default: 'partner',
      },
      planKey: { type: String, default: 'BASIC' },
      planName: { type: String, default: 'INMY Business Basic' },
      billingCycle: {
        type: String,
        enum: ['trial', 'monthly', 'yearly', 'pay_per_bill', 'percentage', 'per_bill'],
        default: 'monthly',
      },
      planPrice: { type: Number, default: 999, min: 0 },
      perBillFee: { type: Number, default: 0, min: 0 },
      monthlyBillLimit: { type: Number, default: 1500, min: 0 },
      monthlyBillsUsed: { type: Number, default: 0, min: 0 },
      staffLimit: { type: Number, default: 2, min: 0 },
      commissionPercentage: { type: Number, default: 0, min: 0, max: 100 },
      commissionDue: { type: Number, default: 0, min: 0 },
      totalCommissionBilled: { type: Number, default: 0, min: 0 },
      totalCommissionPaid: { type: Number, default: 0, min: 0 },
      totalPackagePaid: { type: Number, default: 0, min: 0 },
      registrationFee: { type: Number, default: 0, min: 0 },
      registrationFeePaid: { type: Boolean, default: false },
      registrationReceiptNumber: { type: String, default: '' },
      registeredAt: { type: Date, default: null },
      billingMonth: { type: String, default: '' },
      lastPaidAt: { type: Date, default: null },
      paymentRequired: { type: Boolean, default: false },
      status: {
        type: String,
        enum: ['TRIAL', 'ACTIVE', 'EXPIRED', 'PAYMENT_REQUIRED'],
        default: 'ACTIVE',
      },
      trialEndsAt: {
        type: Date,
        default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
      currentPeriodStart: {
        type: Date,
        default: () => new Date(),
      },
      currentPeriodEnd: {
        type: Date,
        default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
      platformFeeCollected: { type: Number, default: 0, min: 0 },
      billedCount: { type: Number, default: 0, min: 0 },
    },
  },
  { timestamps: true }
);

partnerSchema.index({ restaurantName: 'text', ownerName: 'text', username: 'text', mobile: 'text' });

module.exports = mongoose.model('Partner', partnerSchema);
