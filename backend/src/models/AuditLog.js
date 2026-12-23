const mongoose = require('mongoose');
const { ALL_BUSINESS_TYPES } = require('../config/businessTypes');

const auditLogSchema = new mongoose.Schema(
  {
    actorRole: { type: String, enum: ['admin', 'partner', 'staff', 'inmy_staff', 'inmy_manager'], required: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, required: true },
    actorName: { type: String, required: true },
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', default: null, index: true },
    businessType: {
      type: String,
      enum: [...ALL_BUSINESS_TYPES, 'platform'],
      default: 'platform',
    },
    action: { type: String, required: true, trim: true },
    entityType: { type: String, required: true, trim: true },
    entityId: { type: String, default: '' },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
