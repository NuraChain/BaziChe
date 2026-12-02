import { type Child, createSignal, createMemo, onMount, h, Show, componentScope } from 'azerothjs';

import Icon from '../../icons/icon.component.ts';
import { dragScroll } from '../../lib/drag-scroll.ts';
import { revealIn, whenResized } from '../../lib/reveal.ts';
import { stepAlong } from '../../lib/snap.ts';
import { useDevice } from '../../stores/device.store.ts';
import { useLocale } from '../../stores/locale.store.ts';

const CHOSEN = '[aria-pressed="true"], [aria-current="true"], [aria-current="page"]';

const FADE = 56;

export default function Rail(props: { children?: Child; label?: string; bleed?: boolean; class?: string; inner?: string })
{
    return componentScope(() =>
    {
        const device = useDevice();
        const locale = useLocale();
        const [atStart, setAtStart] = createSignal(true);
        const [atEnd, setAtEnd] = createSignal(true);
        const scrolls = createMemo(() => !(atStart() && atEnd()));
        let scroller: HTMLElement | null = null;

        const measure = () =>
        {
            if (scroller === null)
            {
                return;
            }
            const travelled = Math.abs(scroller.scrollLeft);
            const extent = scroller.scrollWidth - scroller.clientWidth;
            setAtStart.set(travelled <= 1);
            setAtEnd.set(extent <= 1 || travelled >= extent - 1);
        };

        const step = (direction: 1 | -1) =>
        {
            if (scroller === null)
            {
                return;
            }
            const page = Math.max(120, Math.round(scroller.clientWidth * 0.8));
            const target = stepAlong(Math.abs(scroller.scrollLeft), scroller.scrollWidth, page, direction);
            scroller.scrollTo({ left: target * (locale.dir() === 'rtl' ? -1 : 1), behavior: device.reducedMotion() ? 'auto' : 'smooth' });
        };

        const reveal = (behavior: ScrollBehavior) =>
        {
            const chosen = scroller?.querySelector<HTMLElement>(CHOSEN) ?? null;

            if (scroller !== null && chosen !== null)
            {
                revealIn(scroller, chosen, FADE, behavior);
            }
        };
        onMount(() => {
            measure();
            reveal('instant');
            const unwatch = scroller === null ? null : whenResized(scroller, () =>
            {
                measure();
                reveal('instant');
            });
            const chosen = typeof MutationObserver === 'undefined' ? null : new MutationObserver(() => reveal(device.reducedMotion() ? 'auto' : 'smooth'));
            if (chosen !== null && scroller !== null)
            {
                chosen.observe(scroller, { subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-current'] });
            }
            const undrag = scroller === null ? null : dragScroll(scroller);
            return () =>
            {
                unwatch?.();
                chosen?.disconnect();
                undrag?.();
            };
        });

        return h('div',
            {
                class: () => [ 'group/rail relative min-inline-0 data-[start=false]:ltr:[--fade-left:3.5rem] data-[end=false]:ltr:[--fade-right:3.5rem] data-[start=false]:rtl:[--fade-right:3.5rem] data-[end=false]:rtl:[--fade-left:3.5rem]', props.bleed === true ? 'bleed' : '', props.class ?? '' ].filter(Boolean).join(' '),
                'data-start': () => atStart() ? 'true' : 'false',
                'data-end': () => atEnd() ? 'true' : 'false'
            },
            h('div',
                {
                    ref: (element: HTMLDivElement) => scroller = element,
                    class: () => [ 'rail-x flex snap-x gap-2.5 scroll-smooth py-[2px] [mask-image:linear-gradient(to_right,transparent_0,black_var(--fade-left,0px),black_calc(100%-var(--fade-right,0px)),transparent_100%)] fine:group-not-[[data-start=true][data-end=true]]/rail:cursor-grab focus-visible:[outline:2px_solid_var(--accent)] focus-visible:outline-offset-[-2px] focus-visible:rounded-tile motion-reduce:scroll-auto', props.bleed === true ? 'bleed-pad' : '', props.inner ?? '' ].filter(Boolean).join(' '),
                    role: () => props.label === undefined ? undefined : 'group',
                    'aria-label': () => props.label,
                    tabindex: () => scrolls() ? '0' : undefined,
                    onScroll: measure,
                    onKeydown: (event: KeyboardEvent) =>
                    {
                        const forward = event.key === (locale.dir() === 'rtl' ? 'ArrowLeft' : 'ArrowRight');
                        const backward = event.key === (locale.dir() === 'rtl' ? 'ArrowRight' : 'ArrowLeft');
                        if (forward || backward)
                        {
                            event.preventDefault();
                            step(forward ? 1 : -1);
                        }
                    }
                },
                () => props.children
            ),
            Show({
                get when() { return scrolls() && !device.coarse(); },
                children: () => h('div',
                    {
                        class: 'absolute inset-y-0 inset-x-2 flex items-center justify-between pointer-events-none',
                        'aria-hidden': 'true'
                    },
                    h('button',
                        {
                            type: 'button',
                            class: 'inline-flex items-center justify-center inline-8 block-8 rounded-[999px] border border-line bg-lifted text-text [box-shadow:var(--shadow-2)] cursor-pointer pointer-events-auto opacity-0 [transition:opacity_160ms_var(--ease-ui),border-color_160ms_var(--ease-ui)] disabled:invisible group-[:hover]/rail:opacity-100 group-focus-within/rail:opacity-100 [&:hover]:border-line-strong',
                            tabindex: '-1',
                            disabled: () => atStart(),
                            onClick: () => step(-1)
                        },
                        Icon({ name: 'chevron-right', get size() { return 16; }, class: 'icon-flip rotate-180' })
                    ),
                    h('button',
                        {
                            type: 'button',
                            class: 'inline-flex items-center justify-center inline-8 block-8 rounded-[999px] border border-line bg-lifted text-text [box-shadow:var(--shadow-2)] cursor-pointer pointer-events-auto opacity-0 [transition:opacity_160ms_var(--ease-ui),border-color_160ms_var(--ease-ui)] disabled:invisible group-[:hover]/rail:opacity-100 group-focus-within/rail:opacity-100 [&:hover]:border-line-strong',
                            tabindex: '-1',
                            disabled: () => atEnd(),
                            onClick: () => step(1)
                        },
                        Icon({ name: 'chevron-right', get size() { return 16; }, class: 'icon-flip' })
                    )
                )
            })
        );
    });
}
