import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { SRC } from './sources.ts';

const ROOT = join(SRC, '..', '..');

const SKILLS = join(ROOT, 'skills', 'backend');

/** Each skill folder's frontmatter: the name it gives itself and when it says to load it. */
const skills = readdirSync(SKILLS, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) =>
    {
        const file = join(SKILLS, entry.name, 'SKILL.md');
        const text = existsSync(file) ? readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : '';
        const front = /^---\n([\s\S]*?)\n---\n/.exec(text)?.[1] ?? '';
        const field = (key: string) => new RegExp(`^${ key }: (.+)$`, 'm').exec(front)?.[1].trim() ?? '';

        return { folder: entry.name, exists: text !== '', name: field('name'), description: field('description') };
    });

/** The rows of AGENTS.md's skills table: | `name` | `path` | use when |. */
const rows = readFileSync(join(ROOT, 'AGENTS.md'), 'utf8')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => /^\| `([^`]+)` \| `([^`]+)` \| (.+) \|$/.exec(line))
    .filter((match) => match !== null)
    .map(([, name, path, use]) => ({ name, path, use: use.trim() }));

describe('the backend skills and AGENTS.md', () =>
{
    it('are there at all, so the rest is not vacuously true', () =>
    {
        expect(skills.length).toBeGreaterThan(0);
        expect(rows.length).toBeGreaterThan(0);
    });

    it('give every skill a SKILL.md that names itself as its folder and says when to load it', () =>
    {
        for (const skill of skills)
        {
            expect(skill.exists, `${ skill.folder }/SKILL.md`).toBe(true);
            expect(skill.name, `${ skill.folder }: name`).toBe(skill.folder);
            expect(skill.description, `${ skill.folder }: description`).not.toBe('');
        }
    });

    it('list exactly the skills there are, each at its own path', () =>
    {
        expect(rows.map((row) => row.name).sort()).toEqual(skills.map((skill) => skill.folder).sort());

        for (const row of rows)
        {
            expect(row.path).toBe(`skills/backend/${ row.name }/SKILL.md`);
        }
    });

    it('say when to load each skill in the skill\'s own words', () =>
    {
        for (const row of rows)
        {
            expect(row.use, row.name).toBe(skills.find((skill) => skill.folder === row.name)?.description);
        }
    });
});
