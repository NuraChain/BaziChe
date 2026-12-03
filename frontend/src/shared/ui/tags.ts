import { h, type Child } from 'azerothjs';

/**
 * Elements without the `h('div', { class: '...' }, ...)` boilerplate.
 *
 * Every tag here is `h()` with its name filled in, and its first argument says what the element is:
 *
 * ```ts
 * div('flex gap-2', title, body)                        // a class
 * div(['flex gap-2', wide && 'w-full'], body)           // class parts, falsy ones dropped
 * div(() => (open() ? 'block' : 'hidden'), body)        // a class that follows a signal
 * button({ type: 'button', class: 'btn', onClick }, 'Go') // props, as h() takes them
 * span(null, () => count())                             // nothing, then children
 * ```
 *
 * The first argument is never a child, so `span('x')` is a span with the class `x`; write
 * `span(null, 'x')` for one that says x. Like `h()`, a value is bound once and a function is bound
 * live: a class that reads a signal is written `() => ...`, never `open() ? ... : ...`
 * (`tests/tags.spec.ts` refuses that, the way `tools/budgets.mjs` does for `class:`).
 *
 * Nothing is added on top of `h()`: one call, a props object only when there is a class or props,
 * and a class array joined once when nothing in it can change. Server rendering and hydration are
 * `h()`'s own, so a page may mix both spellings.
 */

/** One piece of a class: a string, nothing (`false`, `null`, `undefined`, `''`, `0`), a list, or a getter of any of those. */
export type ClassPart = string | false | 0 | null | undefined | (() => ClassPart) | readonly ClassPart[];

/** An element's attributes, `on*` handlers, DOM properties and `ref`, as `h()` takes them; `class` may be any {@link ClassPart}. */
export interface ElementProps
{
    class?: ClassPart;
    [name: string]: unknown;
}

/** What a tag takes first: its class, its props, or nothing. */
export type Head = ClassPart | ElementProps;

export type Tag = (head?: Head, ...children: Child[]) => HTMLElement;

const live = (part: ClassPart): boolean =>
{
    if (typeof part === 'function')
    {
        return true;
    }

    if (Array.isArray(part))
    {
        for (const one of part as readonly ClassPart[])
        {
            if (live(one))
            {
                return true;
            }
        }
    }

    return false;
};

const joined = (out: string, part: ClassPart): string =>
{
    if (typeof part === 'function')
    {
        return joined(out, part());
    }

    if (!part)
    {
        return out;
    }

    if (typeof part === 'string')
    {
        return out === '' ? part : `${ out } ${ part }`;
    }

    let all = out;

    for (const one of part as readonly ClassPart[])
    {
        all = joined(all, one);
    }

    return all;
};

/**
 * Classes joined by a space, with every falsy part dropped and lists flattened.
 *
 * Joined here and now when no part is a function; when one is, it returns a getter that joins them
 * as it is read, so the effect `h()` puts round a function class follows every signal inside.
 *
 * @example
 * cx('rounded-tile px-3', warn && 'text-danger')        // 'rounded-tile px-3' or '... text-danger'
 * cx('rounded-tile px-3', () => busy() && 'opacity-60') // () => string
 */
export function cx(...parts: ClassPart[]): string | (() => string)
{
    return live(parts) ? () => joined('', parts) : joined('', parts);
}

const isClass = (head: Head): head is ClassPart =>
    head === null || typeof head !== 'object' || Array.isArray(head);

/** The props `h()` is handed for a head: none, `{ class }`, or the props with a list or getter class joined. */
const propsOf = (head: Head | undefined): Record<string, unknown> | null =>
{
    if (head === undefined || head === null || head === '' || head === false || head === 0)
    {
        return null;
    }

    if (typeof head === 'string')
    {
        return { class: head };
    }

    if (isClass(head))
    {
        return { class: cx(head) };
    }

    const given = head.class;

    // A string class, or none, goes through untouched, as does the object: no copy for the common case.
    return typeof given === 'function' || Array.isArray(given) ? { ...head, class: cx(given) } : head;
};

/** A tag for an element this file does not name: `const marquee = tag('marquee')`. */
export function tag(name: string): Tag
{
    return (head, ...children) => h(name, propsOf(head), ...children);
}

export const a = tag('a');
export const article = tag('article');
export const aside = tag('aside');
export const b = tag('b');
export const bdi = tag('bdi');
export const blockquote = tag('blockquote');
export const br = tag('br');
export const button = tag('button');
export const canvas = tag('canvas');
export const code = tag('code');
export const dd = tag('dd');
export const details = tag('details');
export const dialog = tag('dialog');
export const div = tag('div');
export const dl = tag('dl');
export const dt = tag('dt');
export const em = tag('em');
export const fieldset = tag('fieldset');
export const figcaption = tag('figcaption');
export const figure = tag('figure');
export const footer = tag('footer');
export const form = tag('form');
export const h1 = tag('h1');
export const h2 = tag('h2');
export const h3 = tag('h3');
export const h4 = tag('h4');
export const header = tag('header');
export const hr = tag('hr');
export const i = tag('i');
export const img = tag('img');
export const input = tag('input');
export const kbd = tag('kbd');
export const label = tag('label');
export const legend = tag('legend');
export const li = tag('li');
export const main = tag('main');
export const nav = tag('nav');
export const ol = tag('ol');
export const option = tag('option');
export const output = tag('output');
export const p = tag('p');
export const pre = tag('pre');
export const s = tag('s');
export const section = tag('section');
export const select = tag('select');
export const small = tag('small');
export const span = tag('span');
export const strong = tag('strong');
export const summary = tag('summary');
export const table = tag('table');
export const tbody = tag('tbody');
export const td = tag('td');
export const textarea = tag('textarea');
export const th = tag('th');
export const thead = tag('thead');
export const time = tag('time');
export const tr = tag('tr');
export const ul = tag('ul');
export const video = tag('video');

/** SVG, built in its own namespace by `h()` from the tag's name. */
export const svg = tag('svg');
export const circle = tag('circle');
export const g = tag('g');
export const path = tag('path');
export const rect = tag('rect');
export const use = tag('use');
