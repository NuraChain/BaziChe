import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

/**
 * Which part of `src/` may import which, read from the source as text.
 *
 * `app/` combines the features, the features build on `shared/` and `engine/`, and those two never
 * reach back up: a store in `shared/` that imported a feature would drag that feature into every page
 * that draws a button. Every import counts, type-only and dynamic ones included: a dynamic import
 * still ties the layers together, it only moves the cost to later.
 */

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');

/** The folders `src/` was grouped by before it was grouped by feature. Nothing may come back to them. */
const OLD = ['components', 'pages', 'stores', 'services', 'lib', 'data', 'game', 'icons', 'styles'];

const SPECIFIERS = /(?:\bfrom|\bimport|\bimport\(|new URL\()\s*'(\.{1,2}\/[^']+)'/g;

const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]);

const name = (file: string) => relative(SRC, file).replaceAll('\\', '/');

/** Every relative import in `src/`, as `{ from, to }` named relative to `src/`. */
const imports = walk(SRC)
    .filter((file) => file.endsWith('.ts'))
    .flatMap((file) => [...readFileSync(file, 'utf8').matchAll(SPECIFIERS)]
        .map(([, spec]) => ({ from: name(file), to: name(resolve(dirname(file), spec)) })));

/** The layer a file is in: `app`, `shared`, `engine`, `locales`, or `features/<name>`. */
const layer = (file: string) =>
{
    const [top, feature] = file.split('/');

    return top === 'features' ? `features/${ feature }` : top;
};

const crossing = (rule: (from: string, to: string) => boolean) => imports
    .filter(({ from, to }) => rule(layer(from), layer(to)))
    .map(({ from, to }) => `${ from } -> ${ to }`);

describe('the frontend\'s import boundaries', () =>
{
    it('read imports at all, so the rest is not vacuously true', () =>
    {
        expect(imports.length).toBeGreaterThan(1000);
        expect(new Set(imports.map(({ from }) => layer(from)))).toContain('features/chat');
    });

    it('keep shared/ and engine/ below the features and the app', () =>
    {
        expect(crossing((from, to) => (from === 'shared' || from === 'engine') && (to === 'app' || to.startsWith('features/')))).toEqual([]);
    });

    it('keep shared/ below engine/', () =>
    {
        expect(crossing((from, to) => from === 'shared' && to === 'engine')).toEqual([]);
    });

    it('let no feature import the app', () =>
    {
        expect(crossing((from, to) => from.startsWith('features/') && to === 'app')).toEqual([]);
    });

    it('import nothing from the folders src/ used to be grouped by', () =>
    {
        expect(OLD.filter((folder) => existsSync(join(SRC, folder)))).toEqual([]);
        expect(imports.filter(({ to }) => OLD.includes(to.split('/')[0])).map(({ from, to }) => `${ from } -> ${ to }`)).toEqual([]);
    });

    it('resolve every import to a file that is there', () =>
    {
        expect(imports.filter(({ to }) => !existsSync(join(SRC, to))).map(({ from, to }) => `${ from } -> ${ to }`)).toEqual([]);
    });

    // A feature reaching another only through its index.ts waits on a side-effect audit: a barrel that
    // re-exports a store makes every page importing anything from it load that store's chunk too.
    it.todo('let a feature reach another only through its index.ts');
});
