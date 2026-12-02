import { describe, expect, it } from 'vitest';

import { databaseNameOf, ensureDatabase, maintenanceUrlOf, quotedName, type Open } from '../create-database.ts';

/**
 * The start makes the database it is pointed at when Postgres has none of that name, against a
 * server that answers as told: nothing is made when it is there, it is made once on the server's
 * own `postgres` database when it is not, and every other failure stops the start as it came.
 */

const URL_ = 'postgres://app:p%40ss@127.0.0.1:5432/baziche?sslmode=disable';

const failing = (code: string) => Object.assign(new Error(code), { code });

const server = (answers: { target?: Error; create?: Error }) =>
{
    const opened: string[] = [];
    const ran: string[] = [];
    let closed = 0;

    const open: Open = async (url) =>
    {
        opened.push(url);

        if (url === URL_ && answers.target !== undefined)
        {
            throw answers.target;
        }

        return {
            query: async (text) =>
            {
                ran.push(text);

                if (answers.create !== undefined)
                {
                    throw answers.create;
                }
            },
            close: async () =>
            {
                closed += 1;
            }
        };
    };

    return { open, opened, ran, closed: () => closed };
};

describe('ensureDatabase', () =>
{
    it('leaves a database that is there alone', async () =>
    {
        const pg = server({});

        expect(await ensureDatabase(URL_, pg.open)).toBe('there');
        expect(pg.opened).toEqual([URL_]);
        expect(pg.ran).toEqual([]);
        expect(pg.closed()).toBe(1);
    });

    it('makes a missing one on the postgres database, with the same user and options', async () =>
    {
        const pg = server({ target: failing('3D000') });

        expect(await ensureDatabase(URL_, pg.open)).toBe('made');
        expect(pg.opened).toEqual([URL_, 'postgres://app:p%40ss@127.0.0.1:5432/postgres?sslmode=disable']);
        expect(pg.ran).toEqual(['create database "baziche"']);
        expect(pg.closed()).toBe(1);
    });

    it('takes one another server made first as there', async () =>
    {
        const pg = server({ target: failing('3D000'), create: failing('42P04') });

        expect(await ensureDatabase(URL_, pg.open)).toBe('there');
        expect(pg.closed()).toBe(1);
    });

    it('says what to do when the role may not create databases', async () =>
    {
        const pg = server({ target: failing('3D000'), create: failing('42501') });

        await expect(ensureDatabase(URL_, pg.open)).rejects.toThrow(/may not create it.*CREATEDB/);
        expect(pg.closed()).toBe(1);
    });

    it('throws any other failure as it came, and never tries to create', async () =>
    {
        const refused = failing('28P01');
        const pg = server({ target: refused });

        await expect(ensureDatabase(URL_, pg.open)).rejects.toBe(refused);
        expect(pg.opened).toEqual([URL_]);
    });

    it('creates nothing for a url that names no database', async () =>
    {
        const bare = 'postgres://app@127.0.0.1:5432';
        const missing = failing('3D000');
        const open: Open = async () =>
        {
            throw missing;
        };

        await expect(ensureDatabase(bare, open)).rejects.toBe(missing);
    });
});

describe('the names', () =>
{
    it('reads the database a url names, decoded', () =>
    {
        expect(databaseNameOf(URL_)).toBe('baziche');
        expect(databaseNameOf('postgres://a@h/my%20games')).toBe('my games');
        expect(databaseNameOf('postgres://a@h')).toBe('');
    });

    it('points the maintenance url at postgres and keeps the rest', () =>
    {
        expect(maintenanceUrlOf('postgres://a:b@h:1/x?ssl=true')).toBe('postgres://a:b@h:1/postgres?ssl=true');
    });

    it('quotes any name as an identifier', () =>
    {
        expect(quotedName('baziche')).toBe('"baziche"');
        expect(quotedName('a"; drop table x; --')).toBe('"a""; drop table x; --"');
    });
});
