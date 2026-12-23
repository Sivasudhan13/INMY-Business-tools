const mongoose = require('mongoose');

const crmLeadSchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    name: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, default: '', trim: true },
    stage: {
      type: String,
      enum: ['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'WON', 'LOST'],
      default: 'NEW',
    },
    estimatedValue: { type: Number, default: 0, min: 0 },
    followUpDate: { type: Date, default: null },
    notes: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

const hrEmployeeSchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, required: true, trim: true },
    department: { type: String, default: 'Operations', trim: true },
    mobile: { type: String, default: '', trim: true },
    email: { type: String, default: '', trim: true },
    salary: { type: Number, default: 0, min: 0 },
    perDayPay: { type: Number, default: 0, min: 0 },
    leaveDeductionPerDay: { type: Number, default: 0, min: 0 },
    bonus: { type: Number, default: 0, min: 0 },
    deductions: { type: Number, default: 0, min: 0 },
    joinDate: { type: Date, default: Date.now },
    status: { type: String, enum: ['ACTIVE', 'ON_LEAVE', 'INACTIVE'], default: 'ACTIVE' },
    attendanceDays: { type: Number, default: 0, min: 0 },
    halfDays: { type: Number, default: 0, min: 0 },
    leavesTaken: { type: Number, default: 0, min: 0 },
    attendanceLog: [
      {
        date: { type: String, required: true }, // YYYY-MM-DD
        status: { type: String, enum: ['PRESENT', 'HALF_DAY', 'LEAVE'], required: true },
      },
    ],
    performanceScore: { type: Number, default: 85, min: 0, max: 100 },
  },
  { timestamps: true }
);

const financeEntrySchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    type: { type: String, enum: ['INCOME', 'EXPENSE'], required: true },
    category: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    gstAmount: { type: Number, default: 0, min: 0 },
    paymentMethod: { type: String, default: 'CASH', trim: true },
    date: { type: Date, default: Date.now },
    notes: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

const businessProjectSchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    title: { type: String, required: true, trim: true },
    ownerName: { type: String, default: '', trim: true },
    teamMembers: { type: String, default: '', trim: true },
    deadline: { type: Date, default: null },
    status: {
      type: String,
      enum: ['PLANNING', 'IN_PROGRESS', 'COMPLETED', 'ON_HOLD'],
      default: 'IN_PROGRESS',
    },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    tasks: [
      {
        title: { type: String, trim: true },
        done: { type: Boolean, default: false },
      },
    ],
    notes: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

const supportTicketSchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    ticketNumber: { type: String, required: true, trim: true },
    customerName: { type: String, required: true, trim: true },
    customerMobile: { type: String, default: '', trim: true },
    subject: { type: String, required: true, trim: true },
    priority: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH'], default: 'MEDIUM' },
    assignedTo: { type: String, default: 'Support Team', trim: true },
    status: { type: String, enum: ['OPEN', 'IN_PROGRESS', 'RESOLVED'], default: 'OPEN' },
    slaHours: { type: Number, default: 24, min: 1 },
    resolutionNote: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

const jobCardSchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    jobNumber: { type: String, required: true, trim: true },
    customerName: { type: String, required: true, trim: true },
    customerMobile: { type: String, required: true, trim: true },
    deviceOrItem: { type: String, required: true, trim: true },
    issueDescription: { type: String, default: '', trim: true },
    estimatedCost: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['RECEIVED', 'IN_PROGRESS', 'READY', 'DELIVERED'],
      default: 'RECEIVED',
    },
  },
  { timestamps: true }
);

const branchTransferSchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    fromLocation: { type: String, required: true, trim: true },
    toLocation: { type: String, required: true, trim: true },
    itemName: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    note: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

const salaryPayoutSchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    employeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'HrEmployee', default: null },
    employeeName: { type: String, required: true, trim: true },
    role: { type: String, default: '', trim: true },
    mobile: { type: String, default: '', trim: true },
    monthLabel: { type: String, required: true, trim: true },
    amountPaid: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ['CASH', 'UPI', 'BANK', 'CARD'],
      default: 'CASH',
    },
    referenceNo: { type: String, default: '', trim: true },
    receiptNumber: { type: String, required: true, trim: true },
    paidDate: { type: Date, default: Date.now },
    notes: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

module.exports = {
  CrmLead: mongoose.model('CrmLead', crmLeadSchema),
  HrEmployee: mongoose.model('HrEmployee', hrEmployeeSchema),
  FinanceEntry: mongoose.model('FinanceEntry', financeEntrySchema),
  BusinessProject: mongoose.model('BusinessProject', businessProjectSchema),
  SupportTicket: mongoose.model('SupportTicket', supportTicketSchema),
  JobCard: mongoose.model('JobCard', jobCardSchema),
  BranchTransfer: mongoose.model('BranchTransfer', branchTransferSchema),
  SalaryPayout: mongoose.model('SalaryPayout', salaryPayoutSchema),
};
