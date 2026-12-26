const mongoose = require('mongoose');

const adminInfraSchema = new mongoose.Schema(
  {
    cloudProvider: { type: String, default: '', trim: true },
    cloudAccountName: { type: String, default: '', trim: true },
    cloudEmail: { type: String, default: '', trim: true },
    frontendHosting: { type: String, default: '', trim: true },
    frontendEmail: { type: String, default: '', trim: true },
    backendHosting: { type: String, default: '', trim: true },
    backendEmail: { type: String, default: '', trim: true },
    domainName: { type: String, default: '', trim: true },
    domainRegistrar: { type: String, default: '', trim: true },
    domainEmail: { type: String, default: '', trim: true },
    databaseInfo: { type: String, default: '', trim: true },
    summaryParagraph: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const productProjectRecordSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, default: '', trim: true },
    clientName: { type: String, required: true, trim: true },
    businessName: { type: String, required: true, trim: true },
    mobile: { type: String, default: '', trim: true },
    email: { type: String, default: '', trim: true },
    projectUrl: { type: String, default: '', trim: true },
    defaultAdminId: { type: String, default: '', trim: true },
    defaultAdminPassword: { type: String, default: '', trim: true },
    modulesSold: { type: [String], default: [] },
    totalAmount: { type: Number, default: 0, min: 0 },
    advancePaid: { type: Number, default: 0, min: 0 },
    balanceDue: { type: Number, default: 0, min: 0 },
    paymentMode: { type: String, default: 'UPI / Bank Transfer', trim: true },
    responsibleStaffName: { type: String, default: '', trim: true },
    responsibleStaffMobile: { type: String, default: '', trim: true },
    confirmationSigned: { type: Boolean, default: false },
    confirmationSignedAt: { type: Date, default: null },
    amountCollected: { type: Boolean, default: false },
    amountCollectedAt: { type: Date, default: null },
    billingStatus: {
      type: String,
      enum: ['ADVANCE_PENDING', 'CONFIRMATION_SIGNED', 'AMOUNT_COLLECTED', 'COMPLETED'],
      default: 'ADVANCE_PENDING',
    },
    notes: { type: String, default: '', trim: true },
    createdByRole: { type: String, enum: ['admin', 'inmy_manager', 'inmy_staff'], default: 'admin' },
    createdById: { type: mongoose.Schema.Types.ObjectId, default: null },
    createdByName: { type: String, default: '' },
    assignedStaffId: { type: mongoose.Schema.Types.ObjectId, ref: 'InmyStaff', default: null },
    adminInfra: { type: adminInfraSchema, default: () => ({}) },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ProductProjectRecord', productProjectRecordSchema);
