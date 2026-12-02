import type { Logger } from '@azerothjs/logger';

import { ensureDatabase } from '../core/db/create-database.ts';
import { dataSource } from '../core/db/data-source.ts';
import { migrate, migrationSource, targetOf } from '../core/db/migrate.ts';
import { behindTheEntities } from '../core/db/schema.ts';
import type { ServerConfig } from '../core/env.ts';
import { seedReference } from '../seeds/reference.ts';

/**
 * The database, ready to serve: made when Postgres has none of that name, connected, brought to the
 * entities, and holding the rows every environment needs. A database that cannot be brought there
 * stops the start, saying why.
 */
export async function prepareDatabase(config: ServerConfig, log: Logger)
{
    await makeDatabase(config, log);
    await dataSource.initialize();
    log.info('database ready', { pool: config.databasePoolMax });

    await migrateDatabase(log);
    await seedCatalogue(log);

    // Development only, and it refuses to run anywhere else. Real accounts, signing in through the
    // real wallet route, so there is a populated room to look at AND the sealed half of the product
    // has a thread it can be seen on. Imported here and only here, so a production process never loads
    // anything under `dev/`.
    if (config.env === 'development')
    {
        const { seedWalletFixtures } = await import('../dev/seed-wallets.ts');

        await seedWalletFixtures(dataSource, { origin: config.origin, chainId: config.chainId });
        log.info('development fixtures seeded');
    }
}

/**
 * A fresh Postgres needs nothing done by hand: the database `DATABASE_URL` names is made here when it
 * is missing (core/db/create-database.ts), and migrateDatabase then builds its tables.
 */
async function makeDatabase(config: ServerConfig, log: Logger)
{
    try
    {
        if (await ensureDatabase(config.databaseUrl) === 'made')
        {
            log.info('database made', { name: new URL(config.databaseUrl).pathname.slice(1) });
        }
    }
    catch (error)
    {
        log.error('the database could not be reached', {
            reason: error instanceof Error ? error.message : String(error),
            fix: 'check that Postgres is running and that DATABASE_URL names its host, port, user and password'
        });
        process.exit(1);
    }
}

/**
 * The database is brought to the entities before anything reads it, by the start itself
 * (db/migrate.ts): built when empty, every migration file not yet applied run in order, and what
 * still differs applied and written down as the next version. On its own connection, with a
 * migration's time limits.
 */
async function migrateDatabase(log: Logger)
{
    const migrator = migrationSource(dataSource.options);

    try
    {
        await migrator.initialize();

        const done = await migrate(targetOf(migrator), log);

        if (done.done === 'built')
        {
            log.info('schema built onto an empty database');
        }
        else
        {
            if (done.done === 'adopted')
            {
                log.info('schema versioned from here');
            }
            else if (done.applied.length > 0)
            {
                log.info('migrations applied', { applied: done.applied });
            }

            if (done.changed !== null)
            {
                log.info('schema brought to the entities', { version: done.changed.version, statements: done.changed.statements.slice(0, 20) });
            }
        }
    }
    catch (error)
    {
        const code = (error as { driverError?: { code?: string } }).driverError?.code ?? '';

        log.error('the database could not be brought to this version', {
            reason: error instanceof Error ? error.message : String(error),
            ...(code.startsWith('23') || code.startsWith('22') || code === '42804'
                ? { fix: 'the rows in the database cannot take this change as they are (a NOT NULL column with no default on a table that has rows, a value that does not cast): it was rolled back and nothing moved. Give the column a default in its entity, or add a migration file that moves the rows (npm run backend:migration:new), and start again' }
                : {})
        });
        process.exit(1);
    }
    finally
    {
        if (migrator.isInitialized)
        {
            await migrator.destroy();
        }
    }
}

/**
 * The catalogue is part of the product, not development data: every environment needs identical
 * rows and the app is broken without them. The upsert is idempotent, so running it on every boot
 * is how a deploy picks up a changed blurb without a migration.
 */
async function seedCatalogue(log: Logger)
{
    try
    {
        await seedReference(dataSource);
    }
    catch (error)
    {
        if (behindTheEntities(error))
        {
            log.error('this database is behind the entities', {
                reason: error instanceof Error ? error.message : String(error),
                fix: 'the start could not bring the database to the entities: the warning above names what still differs'
            });
            process.exit(1);
        }

        throw error;
    }

    log.info('reference catalogue seeded');
}
