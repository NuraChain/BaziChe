import { componentScope, onCleanup, onMount, type Child } from 'azerothjs';

import { a, img, span } from './tags.ts';

/** How fast a name too long for its card slides past, in pixels a second: slow enough to read. */
const SLIDE_SPEED = 30;

/**
 * A place to go, drawn as a small card: its picture over its name, on the raised surface, in a grid
 * of others like it (the stores and systems an app is fetched from). It is a link, and opens in a new tab.
 *
 * A name wider than its card is not cut off with an ellipsis, which would hide the part that tells two
 * cards apart (`Android (APK file)`): it slides to its end and back, waiting at each end, so all of it
 * is read in turn. Whoever asked for less motion gets the name wrapped onto a second line instead.
 */
export default function LinkCard(props: { href: string; picture: string; children: Child })
{
    return componentScope(() =>
    {
        let frame: HTMLElement | undefined;
        let name: HTMLElement | undefined;
        let slide: Animation | undefined;
        const still = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
            && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        /** Starts, changes or stops the slide for how far the name now overflows its card. */
        const fit = () =>
        {
            if (frame === undefined || name === undefined || typeof name.animate !== 'function')
            {
                return;
            }

            const over = name.scrollWidth - frame.clientWidth;

            slide?.cancel();
            slide = undefined;

            if (over <= 1)
            {
                return;
            }

            // A right-to-left name overflows to the left, so it moves right to show its end.
            const shift = `${ getComputedStyle(frame).direction === 'rtl' ? over : -over }px`;
            const travel = over / SLIDE_SPEED * 1000;
            const wait = 1200;
            const whole = 2 * (travel + wait);

            slide = name.animate([
                { translate: '0', offset: 0 },
                { translate: '0', offset: wait / whole },
                { translate: shift, offset: (wait + travel) / whole },
                { translate: shift, offset: (2 * wait + travel) / whole },
                { translate: '0', offset: 1 }
            ], { duration: whole, iterations: Infinity, easing: 'ease-in-out' });
        };

        onMount(() =>
        {
            if (still || frame === undefined || typeof ResizeObserver === 'undefined')
            {
                return;
            }

            const watch = new ResizeObserver(fit);

            watch.observe(frame);
            onCleanup(() =>
            {
                watch.disconnect();
                slide?.cancel();
            });
        });

        return a({
            href: props.href,
            target: '_blank',
            rel: 'noopener noreferrer',
            class: [
                'flex min-w-0 flex-col items-center justify-center gap-2 rounded-panel border border-line bg-raised px-2 py-4',
                'text-center text-ui-sm font-semibold text-text',
                'transition-[background-color,border-color,scale] duration-150 ease-ui hover:border-line-strong hover:bg-lifted active:scale-[0.98]'
            ]
        },
        img({ src: props.picture, alt: '', width: 32, height: 32, class: 'size-8 object-contain', draggable: 'false' }),
        span({ class: 'max-w-full overflow-hidden', ref: (element: HTMLElement) => frame = element },
            span({ class: still ? 'inline-block' : 'inline-block whitespace-nowrap', ref: (element: HTMLElement) => name = element }, props.children)));
    });
}
