import { DataSource } from 'typeorm';

/**
 * The database `DATABASE_URL` names, made by the start when Postgres has none of that name, so a
 * fresh Postgres needs nothing done by hand: the start makes the database, `migrate()` builds its
 * tables, and every later start brings it to the entities.
 *
 * It asks the named database first and only falls back to the server's `postgres` database to
 * create it, so a role that may not create databases still starts against one that exists.
 */

/** What the start needs from a connection: a query, and an end. */
export interface Connection
{
    query(text: string): Promise<unknown>;
    close(): Promise<void>;
}

export type Open = (url: string) => Promise<Connection>;

/** Postgres: the database named does not exist. */
const NO_SUCH_DATABASE = '3D000';

/** Postgres: it exists already; another server starting beside this one made it first. */
const DUPLICATE_DATABASE = '42P04';

/** Postgres: the role may not do that. */
const NOT_ALLOWED = '42501';

/** pg rejects with its own error; TypeORM wraps some in a `driverError`. */
export const codeOf = (error: unknown) =>
    (error as { code?: string }).code ?? (error as { driverError?: { code?: string } }).driverError?.code ?? '';

/** The database a url names; empty when it names none, and Postgres then takes the user's name. */
export const databaseNameOf = (url: string) => decodeURIComponent(new URL(url).pathname.slice(1));

/** The same server, user and options, on the `postgres` database every server has. */
export function maintenanceUrlOf(url: string)
{
    const next = new URL(url);

    next.pathname = '/postgres';

    return next.toString();
}

/** A name as a quoted identifier: any name a url can carry, never SQL. */
export const quotedName = (name: string) => `"${ name.replaceAll('"', '""') }"`;

/** A connection through TypeORM with no entities: one client, closed when done. */
export const openWithTypeorm: Open = async (url) =>
{
    const db = new DataSource({ type: 'postgres', url, entities: [], extra: { max: 1, connectionTimeoutMillis: 5000 } });

    await db.initialize();

    return { query: (text) => db.query(text), close: () => db.destroy() };
};

/**
 * Makes the database the url names when Postgres has none of that name; answers whether it did.
 * Any other failure (the server down, a wrong password) is thrown as it came, for the start to stop on.
 */
export async function ensureDatabase(url: string, open: Open = openWithTypeorm): Promise<'there' | 'made'>
{
    const name = databaseNameOf(url);

    try
    {
        await (await open(url)).close();

        return 'there';
    }
    catch (error)
    {
        if (name === '' || codeOf(error) !== NO_SUCH_DATABASE)
        {
            throw error;
        }
    }

    const admin = await open(maintenanceUrlOf(url));

    try
    {
        await admin.query(`create database ${ quotedName(name) }`);

        return 'made';
    }
    catch (error)
    {
        if (codeOf(error) === DUPLICATE_DATABASE)
        {
            return 'there';
        }

        if (codeOf(error) === NOT_ALLOWED)
        {
            throw new Error(`the database ${ name } does not exist and this role may not create it: create it once (create database ${ quotedName(name) }), or give the role CREATEDB`);
        }

        throw error;
    }
    finally
    {
        await admin.close();
    }
}
