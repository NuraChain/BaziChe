import { componentScope, For } from 'azerothjs';

import Icon from '../icons/icon.component.ts';
import { fieldset, img, input, label, legend, span } from './tags.ts';

/**
 * A row of round pictures to choose one of: the chosen one grows a little and wears the theme's
 * primary ring and a check.
 *
 * Each is a native radio laid over its picture, so the arrow keys move along the row and a screen
 * reader hears a group of choices, named by `legend` and each by `label`. daisyUI rounds and clips
 * only a `<div>` inside its avatar, and a `<label>` may hold no `<div>`, so the picture's frame clips
 * itself.
 */
export default function PictureChoices<T extends string>(props: {
    /** The radios' group name, the same on the server and in the browser. */
    name: string;
    legend: string;
    items: readonly T[];
    value: string;
    src: (item: T) => string;
    label: (index: number) => string;
    onChange: (item: T) => void;
})
{
    return componentScope(() =>
    {
        const choice = (one: () => T, index: () => number) =>
            label({ class: 'group/choice relative cursor-pointer', 'data-on': () => props.value === one() ? '' : undefined },
                input({
                    type: 'radio',
                    name: props.name,
                    value: () => one(),
                    class: 'absolute inset-0 z-1 m-0 size-full cursor-pointer opacity-0',
                    checked: () => props.value === one(),
                    onChange: () => props.onChange(one()),
                    'aria-label': () => props.label(index())
                }),
                span({ class: 'daisy-avatar', 'aria-hidden': 'true' },
                    span([
                        'block aspect-square w-16 overflow-hidden rounded-full ring-2 ring-base-content/15 ring-offset-2 ring-offset-base-200',
                        'transition-[scale,box-shadow] duration-(--duration-ui) ease-ui',
                        'group-hover/choice:ring-base-content/40 group-data-on/choice:scale-105 group-data-on/choice:ring-primary',
                        // Pressed wins over chosen, so a press on the chosen one still gives way under the finger.
                        'group-active/choice:scale-95! group-active/choice:duration-(--duration-fast)!',
                        'group-has-[:focus-visible]/choice:outline-2 group-has-[:focus-visible]/choice:outline-offset-6 group-has-[:focus-visible]/choice:outline-primary'
                    ],
                    img({ class: 'size-full object-cover', src: () => props.src(one()), alt: '', width: 512, height: 512, decoding: 'async', draggable: 'false' }))),
                span({
                    class: [
                        'pointer-events-none absolute -end-1 -top-1 grid size-6 place-items-center rounded-full',
                        'bg-primary text-primary-content ring-2 ring-base-200',
                        'scale-50 opacity-0 transition-[opacity,scale] duration-(--duration-ui) ease-pop',
                        'group-data-on/choice:scale-100 group-data-on/choice:opacity-100'
                    ],
                    'aria-hidden': 'true'
                },
                Icon({ name: 'selected', size: 14, class: 'stroke-3' })));

        return fieldset('m-0 flex min-w-0 justify-center gap-4 border-0 p-0',
            legend('sr-only', () => props.legend),
            For({ each: [...props.items], key: (one) => one, children: choice }));
    });
}
