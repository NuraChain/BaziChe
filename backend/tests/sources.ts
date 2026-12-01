import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * The server's source as text, for the specs that hold a rule over what is written rather than what
 * it does. Schemas are declared beside the module that owns them (`<module>.schema.ts`, an engine's
 * `<game>.schema.ts`) and the text primitives they share in `core/lib/wire.ts`, so a sweep over "the
 * wire" reads all of them: a rule that read one file would pass by reading the wrong one.
 */
export const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');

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
