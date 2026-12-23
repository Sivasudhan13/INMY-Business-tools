const AuditLog = require('../models/AuditLog');

async function recordAuditLog({
  actorRole = 'partner',
  actorId,
  actorName,
  partnerId = null,
  businessType = 'platform',
  action,
  entityType,
  entityId = '',
  details = {},
}) {
  try {
    if (!actorId) return;
    await AuditLog.create({
      actorRole,
      actorId,
      actorName: actorName || actorRole,
      partnerId,
      businessType,
      action,
      entityType,
      entityId: String(entityId || ''),
      details,
    });
  } catch (err) {
    console.error('[AuditLog Error]', err.message);
  }
}

module.exports = { recordAuditLog };
