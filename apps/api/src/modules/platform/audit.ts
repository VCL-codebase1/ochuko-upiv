import type { PoolClient } from 'pg';

export interface AuditEvent {
  actorUserId: string;
  organizationId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  requestId: string;
}

/** Use the caller's domain transaction after authorizing the mutation. */
export async function recordOrganizationAudit(
  transaction: PoolClient,
  event: AuditEvent,
): Promise<void> {
  await transaction.query(
    `INSERT INTO ochuko.audit_events
      (actor_user_id, actor_type, organization_id, action, resource_type, resource_id, request_id)
     VALUES ($1, 'user', $2, $3, $4, $5, $6)`,
    [
      event.actorUserId,
      event.organizationId,
      event.action,
      event.resourceType,
      event.resourceId,
      event.requestId,
    ],
  );
}
