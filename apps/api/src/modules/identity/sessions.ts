import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { Database } from '../../database/database.module';
import { createRefreshToken, digestRefreshToken } from './credentials';

const uuid = z.uuid();
export type RotationResult =
  | {
      outcome: 'rotated';
      sessionId: string;
      userId: string;
      refreshToken: string;
    }
  | { outcome: 'reused'; sessionId: string; userId: string }
  | { outcome: 'invalid' };

/** Call only after authenticating the token or credential at the transport edge. */
@Injectable()
export class IdentitySessions {
  constructor(private readonly database: Database) {}

  async isActive(sessionId: string, userId: string): Promise<boolean> {
    uuid.parse(sessionId);
    uuid.parse(userId);
    return this.database.transaction(async (client) => {
      const result = await client.query<{ active: boolean }>(
        'SELECT ochuko.identity_session_active($1,$2) AS active',
        [sessionId, userId],
      );
      return result.rows[0]?.active === true;
    });
  }

  async rotate(
    oldRefreshToken: string,
    newExpiresAt: Date,
  ): Promise<RotationResult> {
    let oldDigest: Buffer;
    try {
      oldDigest = digestRefreshToken(oldRefreshToken);
    } catch {
      return { outcome: 'invalid' };
    }
    if (!Number.isFinite(newExpiresAt.getTime()) || newExpiresAt <= new Date())
      return { outcome: 'invalid' };
    const newToken = createRefreshToken();
    const newDigest = digestRefreshToken(newToken);
    const result = await this.database.transaction((client) =>
      client.query<{
        outcome: string;
        session_id: string | null;
        user_id: string | null;
      }>('SELECT * FROM ochuko.identity_rotate_refresh($1,$2,$3)', [
        oldDigest,
        newDigest,
        newExpiresAt,
      ]),
    );
    const row = result.rows[0];
    if (row?.outcome === 'rotated' && row.session_id && row.user_id)
      return {
        outcome: 'rotated',
        sessionId: row.session_id,
        userId: row.user_id,
        refreshToken: newToken,
      };
    if (row?.outcome === 'reused' && row.session_id && row.user_id)
      return {
        outcome: 'reused',
        sessionId: row.session_id,
        userId: row.user_id,
      };
    return { outcome: 'invalid' };
  }

  async revoke(sessionId: string, userId: string): Promise<boolean> {
    uuid.parse(sessionId);
    uuid.parse(userId);
    return this.database.transaction(async (client) => {
      const result = await client.query<{ revoked: boolean }>(
        'SELECT ochuko.identity_revoke_session($1,$2) AS revoked',
        [sessionId, userId],
      );
      return result.rows[0]?.revoked === true;
    });
  }
}
