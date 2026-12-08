import { Inject, Injectable, Module, OnModuleDestroy } from '@nestjs/common';
import { Pool, type PoolClient } from 'pg';
import { CONFIG, type Config } from '../config/config';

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
      SELECT count(*) = 2 AS ready FROM ochuko_migrations.applied
      WHERE name IN ('001_initial_schema.sql', '002_foundation_rls.sql')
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

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}

@Module({ providers: [Database], exports: [Database] })
export class DatabaseModule {}
