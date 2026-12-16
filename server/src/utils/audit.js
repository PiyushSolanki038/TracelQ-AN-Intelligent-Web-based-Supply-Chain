// Pass `tx` when inside prisma.$transaction so the log is atomic with the change
export function audit(db, { userId, action, entityType, entityId, details }) {
  return db.auditLog.create({ data: { userId, action, entityType, entityId, details } });
}
