import { componentScope, type Child } from 'azerothjs';

import { div, form } from './tags.ts';

const CARD = 'flex w-full flex-col items-center gap-6 rounded-panel border border-line bg-field p-6 shadow-3';

/**
 * A screen's card on the app's field surface: one column, centred, its pieces six apart.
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
