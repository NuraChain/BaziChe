import { componentScope, type Child } from 'azerothjs';

import { div, h1, main } from './tags.ts';

/** The night sky behind the screen. One string, so Tailwind's scanner sees the whole class. */
const SKY = 'bg-[radial-gradient(60rem_28rem_at_50%_-8rem,color-mix(in_oklab,var(--accent-fill)_22%,transparent),transparent_70%),radial-gradient(circle_at_calc(100%_+_14rem)_55%,transparent_22rem,color-mix(in_oklab,var(--accent)_60%,transparent)_22.15rem,color-mix(in_oklab,var(--accent-fill)_25%,transparent)_23rem,transparent_28rem),radial-gradient(circle_at_-14rem_30%,transparent_20rem,color-mix(in_oklab,var(--accent)_50%,transparent)_20.15rem,color-mix(in_oklab,var(--accent-fill)_20%,transparent)_21rem,transparent_26rem)]';

/**
 * A whole screen for a page outside the app's frame (the onboarding): the app's ground under a night
 * sky of its primary blue, a bar for a control in the top corner, and one centred column for the
 * content, between the phone's safe areas.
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
        div([
            'flex min-h-dvh flex-col bg-void text-text',
            `${ SKY } bg-fixed bg-no-repeat`
        ],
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
