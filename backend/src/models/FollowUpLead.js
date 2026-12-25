const mongoose = require('mongoose');

const followUpHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    feedback: { type: String, default: '' },
    updatedByRole: { type: String, default: '' },
    updatedByName: { type: String, default: '' },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const followUpLeadSchema = new mongoose.Schema(
  {
    customerName: { type: String, required: true, trim: true },
    businessName: { type: String, default: '', trim: true },
    mobile: { type: String, required: true, trim: true },
    city: { type: String, default: '', trim: true },
    category: { type: String, default: '', trim: true },
    assignedRole: {
      type: String,
      enum: ['inmy_staff', 'inmy_manager'],
      default: 'inmy_staff',
    },
    assignedStaffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InmyStaff',
      default: null,
      index: true,
    },
    assignedManagerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InmyManager',
      default: null,
      index: true,
    },
    assignedByRole: { type: String, default: 'admin' },
    assignedByName: { type: String, default: 'Admin' },
    status: {
      type: String,
      enum: ['PENDING', 'CALLED', 'INTERESTED', 'FOLLOW_UP', 'DEMO_BOOKED', 'CONVERTED', 'NOT_INTERESTED'],
      default: 'PENDING',
    },
    feedback: { type: String, default: '', trim: true },
    nextFollowUpDate: { type: String, default: '', trim: true },
    dailyTargetDate: { type: String, default: () => new Date().toISOString().slice(0, 10) },
    lastCalledAt: { type: Date, default: null },
    history: { type: [followUpHistorySchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('FollowUpLead', followUpLeadSchema);
