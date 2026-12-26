const mongoose = require('mongoose');

const demoAssignmentSchema = new mongoose.Schema(
  {
    cardTitle: { type: String, required: true, trim: true },
    demoUrl: { type: String, required: true, trim: true },
    adminUrl: { type: String, default: '', trim: true },
    extraUrls: {
      type: [
        {
          label: { type: String, trim: true },
          url: { type: String, trim: true },
        },
      ],
      default: [],
    },
    loginId: { type: String, default: '', trim: true },
    loginPassword: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true },
    assignedStaffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InmyStaff',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['SENT', 'VIEWED', 'ACCEPTED', 'DECLINED'],
      default: 'SENT',
    },
    statusUpdatedAt: { type: Date, default: null },
    sentByAdminId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DemoAssignment', demoAssignmentSchema);
