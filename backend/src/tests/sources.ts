import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * The server's source as text, for the specs that hold a rule over what is written rather than what
 * it does. Schemas are declared beside the module that owns them (`<module>.schema.ts`, an engine's
 * `<game>.schema.ts`) and the text primitives they share in `core/lib/wire.ts`, so a sweep over "the
 * wire" reads all of them: a rule that read one file would pass by reading the wrong one.
 */
export const SRC = join(dirname(fileURLToPath(import.meta.url)), '..');

const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]);

/** Every file that declares wire schemas, as `{ name, text }` with `name` relative to `src/`. */
export function schemaSources(): { name: string; text: string }[]
{
    const legacy = join(SRC, 'schemas.ts');
    const files = [
        ...(existsSync(legacy) ? [legacy] : []),
        join(SRC, 'core', 'lib', 'wire.ts'),
        ...walk(SRC).filter((file) => file.endsWith('.schema.ts'))
    ];

    return files.map((file) => ({ name: relative(SRC, file).replaceAll('\\', '/'), text: readFileSync(file, 'utf8') }));
}

const existing = (...files: string[]) => files.filter((file) => existsSync(file));

/**
 * A file of `src/` by name, as text; three names stand for what they were split into. `api.ts` is
 * the combiner and every module's `*.routes.ts`; `core/compose.ts` is the composition root, the
 * pieces it is put together from in `core/compose/`, and every module's `*.port.ts`; `schemas.ts` is every schema file. A rule held over one of them is held over all of
 * what it became, so moving a feature into its module cannot move it out of the rule's sight.
 */
export function sourceText(name: string): string
{
    const all = walk(SRC);

    if (name === 'api.ts')
    {
        return existing(join(SRC, 'api.ts'), ...all.filter((file) => file.endsWith('.routes.ts'))).map((file) => readFileSync(file, 'utf8')).join('\n');
    }

    if (name === 'core/compose.ts')
    {
        const parts = all.filter((file) => relative(SRC, file).replaceAll('\\', '/').startsWith('core/compose/'));

        return existing(join(SRC, 'core', 'compose.ts'), ...parts, ...all.filter((file) => file.endsWith('.port.ts'))).map((file) => readFileSync(file, 'utf8')).join('\n');
    }

    if (name === 'schemas.ts')
    {
        return schemaSources().map(({ text }) => text).join('\n');
    }

    return readFileSync(join(SRC, name), 'utf8');
}
