import { createRoot, createSignal, h } from 'azerothjs';
import { describe, expect, it } from 'vitest';

import { button, cx, div, li, span, svg, tag, ul } from '../src/shared/ui/tags.ts';

const SOURCES = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

const inRoot = <T>(build: () => T) => createRoot(() => build());

describe('cx', () =>
{
    it('joins the parts it is given and drops every falsy one', () =>
    {
        expect(cx('a', false, null, undefined, '', 0, 'b')).toBe('a b');
        expect(cx(['a', ['b', false, ['c']]], 'd')).toBe('a b c d');
        expect(cx()).toBe('');
    });

    it('is a string when nothing can change, and a getter that follows the signal when something can', () =>
    {
        const [on, setOn] = createSignal(false);
        const joined = cx('a', () => on() && 'b', [() => (on() ? ['c', 'd'] : null)]);

        expect(typeof joined).toBe('function');
        expect((joined as () => string)()).toBe('a');
        setOn(true);
        expect((joined as () => string)()).toBe('a b c d');
    });
});

describe('tags', () =>
{
    it('build what h() builds from the same class, props and children', () =>
    {
        const made = inRoot(() => div('flex gap-2', span(null, 'one'), 'two'));
        const same = inRoot(() => h('div', { class: 'flex gap-2' }, h('span', null, 'one'), 'two'));

        expect(made.outerHTML).toBe(same.outerHTML);
        expect(made.outerHTML).toBe('<div class="flex gap-2"><span>one</span>two</div>');
    });

    it('take nothing, a class list or props as the first argument, never a child', () =>
    {
        expect(inRoot(() => span()).outerHTML).toBe('<span></span>');
        expect(inRoot(() => span('x')).outerHTML).toBe('<span class="x"></span>');
        expect(inRoot(() => span(['a', false, 'b'])).outerHTML).toBe('<span class="a b"></span>');
        expect(inRoot(() => button({ type: 'button', class: ['btn', 0, 'lg'], 'aria-label': 'Go' }, 'Go')).outerHTML)
            .toBe('<button type="button" class="btn lg" aria-label="Go">Go</button>');
    });

    it('keep a class that reads a signal live, given as the head or as a prop', () =>
    {
        const [open, setOpen] = createSignal(false);
        const head = inRoot(() => div(() => (open() ? 'block' : 'hidden')));
        const listed = inRoot(() => div(['p-2', () => open() && 'ring']));
        const prop = inRoot(() => div({ id: 'x', class: ['p-2', () => open() && 'ring'] }));

        expect([head.className, listed.className, prop.className]).toEqual(['hidden', 'p-2', 'p-2']);
        setOpen(true);
        expect([head.className, listed.className, prop.className]).toEqual(['block', 'p-2 ring', 'p-2 ring']);
    });

    it('hand events, refs and children on to h() untouched', () =>
    {
        let pressed = 0;
        let held: HTMLElement | null = null;
        const made = inRoot(() => button({ type: 'button', onClick: () => (pressed += 1), ref: (element: HTMLElement) => (held = element) }, 'Go'));

        document.body.append(made);
        made.click();
        made.remove();

        expect(pressed).toBe(1);
        expect(held).toBe(made);
        expect(inRoot(() => ul('list', ['a', 'b'].map((one) => li(null, one)))).outerHTML).toBe('<ul class="list"><li>a</li><li>b</li></ul>');
    });

    it('do not copy props that need nothing joined', () =>
    {
        const props = { class: 'x', id: 'y' };
        const made = inRoot(() => div(props));

        expect(props).toEqual({ class: 'x', id: 'y' });
        expect(made.outerHTML).toBe('<div class="x" id="y"></div>');
    });

    it('build SVG in its namespace, and any other element through tag()', () =>
    {
        expect(inRoot(() => svg({ viewBox: '0 0 1 1' })).namespaceURI).toBe('http://www.w3.org/2000/svg');
        expect(inRoot(() => tag('marquee')('x')).outerHTML).toBe('<marquee class="x"></marquee>');
    });
});

/**
 * A tag's head and `cx(...)` are read once, like `h()`'s props: `div(open() ? 'a' : 'b')` writes the
 * class of the first moment and never again. This reads every file that imports `tags.ts` and refuses
 * a signal read in either one, except inside a `() =>`.
 */

const scanned = (source: string, from: number, stop: (ch: string) => boolean) =>
{
    let depth = 0;
    let quote: string | null = null;

    for (let at = from; at < source.length; at += 1)
    {
        const ch = source[at]!;

        if (quote !== null)
        {
            if (ch === '\\')
            {
                at += 1;
            }
            else if (ch === quote)
            {
                quote = null;
            }

            continue;
        }

        if (ch === '"' || ch === "'" || ch === '`')
        {
            quote = ch;
        }
        else if ('([{'.includes(ch))
        {
            depth += 1;
        }
        else if (')]}'.includes(ch))
        {
            if (depth === 0)
            {
                return at;
            }

            depth -= 1;
        }
        else if (depth === 0 && stop(ch))
        {
            return at;
        }
    }

    return source.length;
};

/** The expression with its strings emptied and every arrow function's body taken out. */
const eagerPart = (expression: string) =>
{
    const code = expression
        .replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g, '""')
        .replace(/`(?:[^`\\]|\\.)*`/g, (literal) => [...literal.matchAll(/\$\{([^}]*)\}/g)].map((part) => part[1]).join(' '));
    let out = '';
    let at = 0;

    for (let arrow = code.indexOf('=>'); arrow !== -1; arrow = code.indexOf('=>', at))
    {
        out += code.slice(at, arrow);
        at = scanned(code, arrow + 2, (ch) => ch === ',');
    }

    return out + code.slice(at);
};

const readsIn = (expression: string) => [...eagerPart(expression).matchAll(/([\w$]+(?:\.[\w$]+)*)\(\)/g)].map((match) => match[1]!);

/** Every tag call's head and every `cx(...)` in a file, as `[what, the code]`. */
const eagerReads = (source: string) =>
{
    const imported = /import\s*\{([^}]*)\}\s*from\s*'[./]*(?:shared\/ui\/)?tags\.ts'/.exec(source);

    if (imported === null)
    {
        return [];
    }

    const names = imported[1]!.split(',')
        .map((one) => one.trim().split(/\s+as\s+/).pop()!)
        .filter((one) => one !== '' && !one.startsWith('type '));
    const found: string[] = [];

    for (const name of names)
    {
        for (const call of source.matchAll(new RegExp(`(?<![\\w$.])${ name.replace('$', '\\$') }\\(`, 'g')))
        {
            const open = call.index + call[0].length;
            const head = source.slice(open, name === 'cx' ? scanned(source, open, () => false) : scanned(source, open, (ch) => ch === ','));
            const reads = readsIn(head);

            if (reads.length > 0)
            {
                found.push(`${ name }(${ head.trim().slice(0, 60) }...) reads ${ reads.join(', ') } once`);
            }
        }
    }

    return found;
};

describe('a class bound once from a signal', () =>
{
    it('is found in a head, a class prop and cx(), and not inside a () =>', () =>
    {
        const file = (body: string) => `import { cx, div, span } from '../../../shared/ui/tags.ts';\n${ body }`;

        expect(eagerReads(file(`div(open() ? 'a' : 'b', x)`))).toHaveLength(1);
        expect(eagerReads(file(`div({ id: 'x', class: ['a', busy() && 'b'] })`))).toHaveLength(1);
        expect(eagerReads(file(`span(cx('a', on() && 'b'))`))).toHaveLength(2);
        expect(eagerReads(file(`div(() => (open() ? 'a' : 'b'), count())`))).toEqual([]);
        expect(eagerReads(file(`div(['a', () => busy() && 'b'], { onClick: () => go() })`))).toEqual([]);
        expect(eagerReads(file(`div(\`a \${ tone() }\`)`))).toHaveLength(1);
        expect(eagerReads(file(`div('done() is only words')`))).toEqual([]);
    });

    it('is nowhere in the app', () =>
    {
        const problems = Object.entries(SOURCES).flatMap(([file, source]) => eagerReads(source).map((said) => `${ file }: ${ said }`));

        expect(problems).toEqual([]);
    });
});
