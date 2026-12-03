import { componentScope, type Child } from 'azerothjs';

import { div, form } from './tags.ts';

/**
 * daisyUI's card on the theme's raised surface: one column, centred, its pieces six apart.
 *
 * Given `onSubmit` its body is a form, so Enter in a field and a submit button both send it; the
 * browser's own checks are off (`novalidate`), because the page says what is wrong in its own words.
 */
export default function Card(props: { onSubmit?: (event: Event) => void; children: Child })
{
    return componentScope(() =>
    {
        const body = 'daisy-card-body items-center gap-6';

        return div('daisy-card w-full border border-base-content/10 bg-base-200 shadow-xl',
            props.onSubmit === undefined
                ? div(body, props.children)
                : form({ class: body, novalidate: true, onSubmit: (event: Event) => props.onSubmit?.(event) }, props.children));
    });
}
