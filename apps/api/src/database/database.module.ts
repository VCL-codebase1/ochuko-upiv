import { Inject, Injectable, Module, OnModuleDestroy } from '@nestjs/common';
import { Pool, type PoolClient } from 'pg';
import { CONFIG, type Config } from '../config/config';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import * as schema from './schema';

// The provider owns BEGIN/COMMIT/ROLLBACK for this checked-out connection.
export type DatabaseSession = Omit<
  NodePgDatabase<typeof schema>,
  'transaction'
>;

@Injectable()
export class Database implements OnModuleDestroy {
  private readonly pool: Pool;

  constructor(@Inject(CONFIG) config: Config) {
    this.pool = new Pool({
      connectionString: config.DATABASE_URL,
      max: 8,
      connectionTimeoutMillis: 3000,
      statement_timeout: 5000,
    });
    this.pool.on('error', () =>
      console.error(JSON.stringify({ event: 'database_pool_error' })),
    );
  }

  async assertReady(): Promise<void> {
    const result = await this.pool.query<{ ready: boolean }>(`
      SELECT count(*) = 13 AS ready FROM ochuko_migrations.applied
      WHERE name IN ('001_initial_schema.sql', '002_foundation_rls.sql', '003_consumer_education.sql', '004_privacy_notices.sql', '005_public_safety_alerts.sql', '006_product_list_preparation.sql', '007_batch_list_preparation.sql', '008_organization_profile_preparation.sql', '009_identity_sessions.sql', '010_identity_auth_context.sql', '011_identity_membership_access.sql', '012_public_report_submission.sql', '013_public_image_verification.sql')
        AND current_user = 'ochuko_app'
        AND EXISTS (
          SELECT 1 FROM pg_roles WHERE rolname = current_user
            AND NOT rolsuper AND NOT rolbypassrls
        )
    `);
    if (!result.rows[0]?.ready)
      throw new Error('Database runtime role or migration check failed');
  }

  async transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    let discard = false;
    try {
      await client.query('BEGIN');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        discard = true;
      }
      throw error;
    } finally {
      client.release(discard);
    }
  }

  /** The existing transaction owns connection release, commit and rollback. */
  async drizzleTransaction<T>(
    work: (session: DatabaseSession) => Promise<T>,
  ): Promise<T> {
    return this.transaction((client) => work(drizzle(client, { schema })));
  }

  /**
   * Call only after authenticating and authorizing server-side membership.
   * organizationId must come from that verified membership.
   */
  async tenantTransaction<T>(
    organizationId: string,
    work: (session: DatabaseSession) => Promise<T>,
  ): Promise<T> {
    z.uuid().parse(organizationId);
    return this.drizzleTransaction(async (session) => {
      await session.execute(
        sql`select set_config('app.current_organization_id', ${organizationId}, true)`,
      );
      return work(session);
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}

@Module({ providers: [Database], exports: [Database] })
export class DatabaseModule {}
