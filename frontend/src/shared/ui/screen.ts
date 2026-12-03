import { componentScope, type Child } from 'azerothjs';

import { div, h1, main } from './tags.ts';

/**
 * A whole screen in a daisyUI theme, for a page outside the app's frame (the onboarding): the theme's
 * ground with a faint wash of its primary from above, a bar for a control in the top corner, and one
 * centred column for the content, between the phone's safe areas.
 *
 * The theme is set here with `data-theme`, so everything inside takes daisyUI's colours and the rest
 * of the app keeps its own. Whatever has the keyboard is outlined in the theme's primary; a daisyUI
 * field is outlined round its box, so it takes primary there and not on the input inside.
 */
export default function Screen(props: {
    /** The screen's name, for a screen reader: the page's one `<h1>`, not drawn. */
    title: string;
    /** Sits in the top corner where a line of text ends (the language picker). */
    corner?: Child;
    children: Child;
})
{
    return componentScope(() =>
        div({
            'data-theme': 'night',
            class: [
                'flex min-h-dvh flex-col bg-base-100 text-base-content',
                '[&_:focus-visible:not(input)]:outline-2! [&_:focus-visible:not(input)]:outline-offset-2! [&_:focus-visible:not(input)]:outline-primary!',
                '[&_.daisy-input:focus-within]:outline-primary! [&_.daisy-input:focus-within]:border-base-content/20!',
                'bg-[radial-gradient(60rem_28rem_at_50%_-8rem,color-mix(in_oklab,var(--color-primary)_20%,transparent),transparent_70%)]'
            ]
        },
        div([
            'flex justify-end rtl:justify-start pt-[calc(env(safe-area-inset-top,0px)+0.75rem)]',
            'pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]'
        ], props.corner),
        main({
            id: 'main',
            class: [
                'mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-6',
                'px-4 pt-4 pb-[calc(env(safe-area-inset-bottom,0px)+2rem)]',
                '[@media(min-height:46rem)]:justify-center [@media(min-height:46rem)]:pt-0'
            ]
        },
        h1('sr-only', () => props.title),
        props.children)));
}
