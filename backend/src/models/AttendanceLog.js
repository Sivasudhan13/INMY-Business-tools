const mongoose = require('mongoose');

const attendanceLogSchema = new mongoose.Schema(
  {
    personRole: {
      type: String,
      enum: ['inmy_staff', 'inmy_manager'],
      required: true,
      index: true,
    },
    personId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    date: {
      type: String,
      required: true, // YYYY-MM-DD
      index: true,
    },
    firstLoginAt: { type: Date, default: Date.now },
    lastLoginAt: { type: Date, default: Date.now },
    status: { type: String, enum: ['PRESENT'], default: 'PRESENT' },
  },
  { timestamps: true }
);

attendanceLogSchema.index({ personRole: 1, personId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('AttendanceLog', attendanceLogSchema);
