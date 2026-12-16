import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { createPublicKey } from 'node:crypto';
import { z } from 'zod';
import { CONFIG, type Config } from '../../config/config';
import { Database } from '../../database/database.module';
import { verifyAccessToken } from './credentials';
import { IdentitySessions } from './sessions';
import type { VerifiedMembership } from './access';
import type { MembershipResolver } from './organization-access.guard';

const rowSchema = z.object({
  principalId: z.uuid(),
  organizationId: z.uuid(),
  active: z.boolean(),
  permissions: z.array(z.string()),
});

@Injectable()
export class MembershipResolverService implements MembershipResolver {
  private readonly publicKey;

  constructor(
    private readonly database: Database,
    private readonly sessions: IdentitySessions,
    @Inject(CONFIG) private readonly config: Config,
  ) {
    if (config.AUTH_ACCESS_PUBLIC_KEY_PEM) {
      this.publicKey = createPublicKey(config.AUTH_ACCESS_PUBLIC_KEY_PEM);
    }
  }

  async resolve(
    accessToken: string,
    organizationId: string,
  ): Promise<VerifiedMembership | undefined> {
    if (
      !z.uuid().safeParse(organizationId).success ||
      !this.publicKey ||
      !this.config.AUTH_ISSUER ||
      !this.config.AUTH_AUDIENCE
    ) {
      return undefined;
    }
    let claims;
    try {
      claims = await verifyAccessToken(
        accessToken,
        this.publicKey,
        this.config.AUTH_ISSUER,
        this.config.AUTH_AUDIENCE,
      );
    } catch {
      throw new UnauthorizedException();
    }
    const active = await this.sessions.isActive(
      claims.sessionId,
      claims.principalId,
    );
    if (!active) throw new UnauthorizedException();

    const result = await this.database.transaction((client) =>
      client.query<{ access: unknown }>(
        'SELECT ochuko.identity_membership_access($1,$2,$3) AS access',
        [claims.sessionId, claims.principalId, organizationId],
      ),
    );
    const parsed = rowSchema.safeParse(result.rows[0]?.access);
    if (!parsed.success) return undefined;
    return {
      principalId: parsed.data.principalId,
      organizationId: parsed.data.organizationId,
      active: parsed.data.active,
      permissions: new Set(parsed.data.permissions),
    };
  }
}
