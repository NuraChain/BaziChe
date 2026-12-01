import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { strikes, type WaitingSeat } from '../tables.sweep.ts';

const HERE = dirname(fileURLToPath(import.meta.url));

const read = (...path: string[]) => readFileSync(join(HERE, '..', '..', '..', '..', 'src', ...path), 'utf8');

const at = (tableId: string, userId: string): WaitingSeat => ({ tableId, userId });

const NOBODY = new Set<string>();

describe('who a sweep of the waiting tables stands up', () =>
{
    it('only suspects somebody the first time it finds them away', () =>
    {
        const first = strikes(NOBODY, [at('felt', 'sara')]);

        expect(first.vacate).toEqual([]);
        expect([...first.next]).toHaveLength(1);
    });

    it('stands them up the second time in a row, and the strike is spent', () =>
    {
        const first = strikes(NOBODY, [at('felt', 'sara')]);
        const second = strikes(first.next, [at('felt', 'sara')]);

        expect(second.vacate).toEqual([at('felt', 'sara')]);
        expect([...second.next]).toEqual([]);
    });

    it('forgets the strike of somebody who is back by the second sweep', () =>
    {
        const first = strikes(NOBODY, [at('felt', 'sara')]);
        const back = strikes(first.next, []);
        const awayAgain = strikes(back.next, [at('felt', 'sara')]);

        expect(back.vacate).toEqual([]);
        expect([...back.next]).toEqual([]);
        expect(awayAgain.vacate).toEqual([]);
        expect(strikes(awayAgain.next, [at('felt', 'sara')]).vacate).toEqual([at('felt', 'sara')]);
    });

    it('drops a chair that emptied by itself, so the set holds only chairs somebody is still away from', () =>
    {
        const first = strikes(NOBODY, [at('felt', 'sara'), at('felt', 'omid'), at('baize', 'mina')]);
        const second = strikes(first.next, [at('felt', 'omid')]);

        expect(second.vacate).toEqual([at('felt', 'omid')]);
        expect([...second.next]).toEqual([]);
        expect(strikes(second.next, [at('felt', 'sara')]).vacate).toEqual([]);
    });

    it('keeps a strike to the table it was earned at', () =>
    {
        const first = strikes(NOBODY, [at('felt', 'sara')]);
        const second = strikes(first.next, [at('felt', 'sara'), at('baize', 'sara'), at('felt', 'omid')]);

        expect(second.vacate).toEqual([at('felt', 'sara')]);
        expect(strikes(second.next, [at('baize', 'sara'), at('felt', 'omid')]).vacate).toEqual([at('baize', 'sara'), at('felt', 'omid')]);
    });

    it('suspects afresh somebody it stood up who is still in the chair, so a chair that would not come free is tried again', () =>
    {
        const first = strikes(NOBODY, [at('felt', 'sara')]);
        const second = strikes(first.next, [at('felt', 'sara')]);
        const third = strikes(second.next, [at('felt', 'sara')]);

        expect(third.vacate).toEqual([]);
        expect(strikes(third.next, [at('felt', 'sara')]).vacate).toEqual([at('felt', 'sara')]);
    });

    it('answers a new set and leaves the one it was handed as it was', () =>
    {
        const first = strikes(NOBODY, [at('felt', 'sara')]);
        const held = [...first.next];

        strikes(first.next, [at('felt', 'sara'), at('felt', 'omid')]);

        expect([...first.next]).toEqual(held);
        expect([...NOBODY]).toEqual([]);
    });

    it('is worked out by a module that imports nothing, with no clock in it', () =>
    {
        const source = read('api', 'tables', 'tables.sweep.ts');

        expect(source).not.toMatch(/^\s*import\s/m);
        expect(source).not.toMatch(/\bfrom\s+['"]/);
        expect(source).not.toMatch(/\b(require|import)\s*\(/);
        expect(source).not.toMatch(/\bDate\b|setTimeout|setInterval/);
    });
});

describe('what runs the sweep of the waiting tables', () =>
{
    const main = read('main.ts');

    const jobs = read('start', 'jobs.ts');

    const shutdown = main.slice(main.indexOf('beforeShutdown:'), main.indexOf('beforeExit:'));

    const sweep = jobs.slice(jobs.indexOf('const stopTables ='), jobs.indexOf('const stopCalls ='));

    it('is the server, every thirty seconds, on a timer that is set again only when a sweep has finished', () =>
    {
        expect(sweep).toMatch(/repeating\(30_000, 30_000, \(\) => ports\.jobs\.sweepTables\(\)/);
        expect(jobs).not.toMatch(/setInterval\([^)]*sweepTables/);

        const repeating = jobs.slice(jobs.indexOf('function repeating('), jobs.indexOf('function newlyFailed'));

        expect(repeating).toMatch(/void pass\(\)\.finally\(\(\) =>\s*\{\s*if \(timer !== null\)\s*\{\s*timer = setTimeout\(run, everyMs\);/);
        expect(repeating).not.toMatch(/setInterval/);
    });

    it('logs a sweep that failed and a chair that would not come free, and throws neither', () =>
    {
        expect(sweep).toMatch(/\.catch\(\(error: unknown\) => log\.error\('table sweep failed'/);
        expect(sweep).toMatch(/log\.error\('chair not freed'/);
    });

    it('says after each sweep how many are waiting for each game, and how long the longest has waited', () =>
    {

        expect(sweep).toMatch(/await ports\.jobs\.waiting\(\)/);
        expect(sweep).toMatch(/if \(games\.length > 0\)\s*\{\s*log\.info\('waiting for a game', \{ games \}\);\s*\}/);
        expect(sweep.indexOf('ports.jobs.waiting()')).toBeLessThan(sweep.indexOf(".catch((error: unknown) => log.error('table sweep failed'"));
    });

    it('says once, when it begins, that another server is using the database', () =>
    {
        expect(jobs).toMatch(/^    let crowded = false;$/m);
        expect(readFileSync(new URL('../../../core/db/data-source.ts', import.meta.url), 'utf8')).toMatch(/^    applicationName: `baziche \$\{ randomUUID\(\)\.slice\(0, 8\) \}`,$/m);
        expect(sweep).toMatch(/const others = await ports\.jobs\.otherServers\(\);\s*if \(others > 0 && !crowded\)\s*\{\s*log\.warn\('another server is using this database[^']*', \{ others \}\);\s*\}\s*crowded = others > 0;/);
    });

    it('hands the ports a way to say what a search did', () =>
    {
        expect(main).toMatch(/\}, \(event, fields, level = 'info'\) => log\[level\]\(event, fields\), undefined, \{ health: \(\) => ops\.health\(\), watch: monitor \}\);/);
    });

    it('is stopped on the way down, before the hub lets everybody go and has nobody left to call here', () =>
    {
        const stop = jobs.slice(jobs.indexOf('async stop()'));

        expect(stop).toMatch(/^\s+stopTables\(\);$/m);
        expect(shutdown.indexOf('await jobs.stop();')).toBeGreaterThan(-1);
        expect(shutdown.indexOf('await jobs.stop();')).toBeLessThan(shutdown.indexOf('hub.closeAll('));
    });

    it('is told everybody is here from the moment the server starts going down, never by a hub that has just let everybody go', () =>
    {
        expect(main).toMatch(/let goingDown = false;/);
        expect(main).toMatch(/buildPorts\(dataSource, config, hub, \{\s*present: \(userIds\) => goingDown \? new Set\(userIds\) : hub\.present\(userIds\),[^}]*\}, \(event, fields, level = 'info'\) => log\[level\]\(event, fields\), undefined, \{ health: \(\) => ops\.health\(\), watch: monitor \}\)/);
        expect(main).not.toMatch(/buildPorts\(dataSource, config, hub, hub\)/);
        expect(main.match(/goingDown = true;/g)).toHaveLength(1);
        expect(shutdown.indexOf('goingDown = true;')).toBeGreaterThan(-1);
        expect(shutdown.indexOf('goingDown = true;')).toBeLessThan(shutdown.indexOf('hub.closeAll('));
    });
});
