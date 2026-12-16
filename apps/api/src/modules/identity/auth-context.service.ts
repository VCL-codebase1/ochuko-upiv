import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { createPublicKey } from 'node:crypto';
import { CONFIG, type Config } from '../../config/config';
import { Database } from '../../database/database.module';
import { verifyAccessToken } from './credentials';
import { IdentitySessions } from './sessions';

interface AuthContextRow {
  subjectId: string;
  displayName: string | null;
  mfaRequired: boolean;
  memberships: Array<{
    organizationId: string;
    organizationName: string;
    roles: string[];
    facilityIds: string[];
  }>;
}

@Injectable()
export class AuthContextService {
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

  async getContext(authorization: string | undefined) {
    const token = /^Bearer\s+([A-Za-z0-9\-._~+/]+=*)$/i.exec(
      authorization ?? '',
    )?.[1];
    if (
      !token ||
      !this.publicKey ||
      !this.config.AUTH_ISSUER ||
      !this.config.AUTH_AUDIENCE
    ) {
      throw new UnauthorizedException();
    }

    let claims;
    try {
      claims = await verifyAccessToken(
        token,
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
      client.query<{ context: AuthContextRow | null }>(
        'SELECT ochuko.identity_auth_context($1,$2) AS context',
        [claims.sessionId, claims.principalId],
      ),
    );
    const context = result.rows[0]?.context;
    if (!context) throw new UnauthorizedException();
    return context;
  }
}
