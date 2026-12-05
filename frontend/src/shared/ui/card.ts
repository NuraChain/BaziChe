import { componentScope, type Child } from 'azerothjs';

import { div, form } from './tags.ts';
import { GLASS_SHEET } from './variants.ts';

const CARD = [
    'flex w-full flex-col items-center gap-6 p-6 rounded-[1.75rem]',
    GLASS_SHEET,
    'shadow-[inset_0_1px_0_color-mix(in_oklab,var(--accent)_30%,transparent),0_0_48px_-12px_color-mix(in_oklab,var(--accent-fill)_60%,transparent),var(--shadow-3)]'
].join(' ');

/**
 * A screen's card, frosted glass over its sky: one column, centred, its pieces six apart.
 *
 * Given `onSubmit` it is a form, so Enter in a field and a submit button both send it; the
 * browser's own checks are off (`novalidate`), because the page says what is wrong in its own words.
 */
export default function Card(props: { onSubmit?: (event: Event) => void; children: Child })
{
    return componentScope(() =>
        props.onSubmit === undefined
            ? div(CARD, props.children)
            : form({ class: CARD, novalidate: true, onSubmit: (event: Event) => props.onSubmit?.(event) }, props.children));
}
