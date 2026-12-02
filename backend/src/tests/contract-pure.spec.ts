import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { SRC } from './sources.ts';

/**
 * Nothing the browser loads through `contract.ts` reaches a server-only package.
 *
 * In development vite serves every file the contract imports as it is, so one value import of
 * `@azerothjs/http` (whose root and `/api` entries build an AsyncLocalStorage at load) breaks every
 * page with "AsyncLocalStorage is not a constructor", and a production build hides it by tree-shaking.
 * Any `node:` import is the same: vite stubs it in the client, and touching the stub throws while the
 * page loads. Type-only imports are erased and are not followed. `@azerothjs/http/api/shared` is the browser's
 * half of that package and is allowed.
 */

const SERVER_ONLY = [/^@azerothjs\/http(\/api|\/node)?$/, /^@azerothjs\/ws/, /^typeorm/, /^pg$/, /^node:/];

const IMPORTS = /^\s*(?:import|export)\s+(type\s+)?(?:[^'";]*?\sfrom\s+)?'([^']+)'/gm;

/** Every value import the browser follows from `start`, each with the chain of files that led to it. */
export function serverOnlyReached(start: string)
{
    const from = new Map<string, string | null>([[start, null]]);
    const queue = [start];
    const found: string[] = [];

    for (let file = queue.shift(); file !== undefined; file = queue.shift())
    {
        for (const [, typeOnly, spec] of readFileSync(file, 'utf8').matchAll(IMPORTS))
        {
            if (typeOnly !== undefined)
            {
                continue;
            }

            if (spec.startsWith('.'))
            {
                const next = resolve(dirname(file), spec);

                if (existsSync(next) && !from.has(next))
                {
                    from.set(next, file);
                    queue.push(next);
                }
            }
            else if (SERVER_ONLY.some((rule) => rule.test(spec)))
            {
                const chain: string[] = [];

                for (let at: string | null | undefined = file; at; at = from.get(at))
                {
                    chain.push(relative(SRC, at).replaceAll('\\', '/'));
                }

                found.push(`${ spec } <= ${ chain.join(' <= ') }`);
            }
        }
    }

    return found;
}

describe('what contract.ts brings into the browser', () =>
{
    it('reaches no server-only package', () =>
    {
        expect(serverOnlyReached(join(SRC, 'contract.ts'))).toEqual([]);
    });
});
