const mongoose = require('mongoose');

const staffTaskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    assignedToStaffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InmyStaff',
      required: true,
      index: true,
    },
    assignedByManagerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InmyManager',
      required: true,
      index: true,
    },
    priority: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH'], default: 'MEDIUM' },
    dueDate: { type: Date, default: null },
    status: {
      type: String,
      enum: ['PENDING', 'IN_PROGRESS', 'COMPLETED'],
      default: 'PENDING',
      index: true,
    },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('StaffTask', staffTaskSchema);
