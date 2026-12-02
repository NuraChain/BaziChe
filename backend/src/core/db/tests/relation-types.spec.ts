import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * Every relation field is typed `Relation<X>` (or a union such as `X | null`), never a bare `X`.
 *
 * With decorator metadata on, a bare class type compiles to `__metadata("design:type", X)`, which
 * reads `X` the moment the file loads. The modules import each other through their indexes in a
 * loop (auth's Session loads devices, devices reach back into auth for User), so whichever entity
 * loads first meets a class not yet defined and the start dies with "Cannot access 'User' before
 * initialization". `Relation<>` (and a union) compiles to `Object`, which reads nothing. The test
 * runner loads files in another order and never sees the crash, so the source is read instead.
 */

const API = join(import.meta.dirname, '..', '..', '..', 'api');

const entityFiles = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? entityFiles(join(dir, entry.name)) : entry.name.endsWith('.entity.ts') ? [join(dir, entry.name)] : []);

/** The field under each relation decorator whose type is one bare class. */
export function bareRelations(source: string)
{
    const lines = source.split(/\r?\n/);
    const found: string[] = [];

    lines.forEach((line, at) =>
    {
        if (!/^\s+@(ManyToOne|OneToOne|OneToMany|ManyToMany)\(/.test(line))
        {
            return;
        }

        const field = lines.slice(at + 1, at + 5).find((next) => /^\s+\w+!:/.test(next));

        if (field !== undefined && /^\s+\w+!: [A-Z]\w*(\[\])?;$/.test(field))
        {
            found.push(field.trim());
        }
    });

    return found;
}

describe('relation field types', () =>
{
    it('finds a bare one and passes the safe ones', () =>
    {
        const source = [
            '    @ManyToOne(() => User)',
            '    @JoinColumn({ name: \'user_id\' })',
            '    user!: User;',
            '    @ManyToOne(() => User)',
            '    staff!: User | null;',
            '    @ManyToOne(() => Device)',
            '    device!: Relation<Device>;'
        ].join('\n');

        expect(bareRelations(source)).toEqual(['user!: User;']);
    });

    it('types every relation in every entity as Relation<> or a union', () =>
    {
        const bare = entityFiles(API).flatMap((file) =>
            bareRelations(readFileSync(file, 'utf8')).map((field) => `${ relative(API, file) }: ${ field }`));

        expect(bare).toEqual([]);
    });
});
