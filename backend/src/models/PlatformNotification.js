const mongoose = require('mongoose');

const platformNotificationSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    createdByManagerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InmyManager',
      default: null,
    },
    createdByName: { type: String, default: 'INMY Manager', trim: true },
    targetType: {
      type: String,
      enum: [
        'ALL_STAFF',
        'SPECIFIC_STAFF',
        'ALL_PARTNERS',
        'PARTNER_BY_CATEGORY',
        'SPECIFIC_PARTNER',
      ],
      required: true,
      index: true,
    },
    targetStaffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InmyStaff',
      default: null,
      index: true,
    },
    targetBusinessCategory: { type: String, default: '', trim: true, index: true },
    targetPartnerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Partner',
      default: null,
      index: true,
    },
    readBy: [{ type: String }],
  },
  { timestamps: true }
);

module.exports = mongoose.model('PlatformNotification', platformNotificationSchema);
