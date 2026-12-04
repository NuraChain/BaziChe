import { untrack, useMatch, useNavigate, useRoute, type Child, createSignal, createMemo, onMount, h, Show, componentScope } from 'azerothjs';

import Icon from '../icons/icon.component.ts';
import { attachGestures, PULL_ARM } from '../lib/gestures.ts';
import { haptic } from '../lib/haptics.ts';
import { parentOf } from '../lib/route-meta.ts';
import { runtime } from '../lib/runtime.ts';
import { scrollMemory } from '../lib/scroll-memory.ts';
import { useDevice } from '../stores/device.store.ts';
import { useLocale } from '../i18n/locale.store.ts';
import { leave, useShell } from '../stores/shell.store.ts';
import Spinner from './spinner.ts';

/**
 * How wide the column inside a page is allowed to get.
 *
 * It used to be a `narrow` boolean, and "no cap at all" was not sayable - it happened as a SIDE
 * EFFECT of `padded={ false }`, because the max-width lived inside that guard. Splitting padding
 * from width was right, and it took the chat thread's full bleed with it: the one page that passes
 * `padded={ false }` silently gained a 96rem cap it had never had.
 *
 * TWO intents, and the default is to fill. The shell is already a three-column grid - a fixed rail
 * or sidebar, the page, and the social panel - so the page's column is ALREADY bounded by the
 * things either side of it. A second cap inside that column is the same job done twice by two
 * numbers that know nothing about each other, and on a wide monitor the 96rem one won: at 2560 the
 * column is 2016px and the content sat in the middle 1536 of it, with 240px of dead ground on each
 * side and a top bar capped to match, so its search box floated inwards while the social panel
 * beside it stayed flush against the edge.
 *
 * `narrow` is the exception and says what it is for: a form or a page of prose, where the limit is
 * the reading line rather than the furniture. Four pages ask for it.
 */
export type PageWidth = 'narrow' | 'full';

const PAGE_WIDTH: Record<PageWidth, string> = {
    narrow: 'max-w-[44rem]',
    full: ''
};

export default function Page(props: { children?: Child; padded?: boolean; width?: PageWidth; fill?: boolean; class?: string; label?: string; onRefresh?: () => void })
{
    return componentScope(() =>
    {
        const route = useRoute();
        const match = useMatch();
        const device = useDevice();
        const locale = useLocale();
        const shell = useShell();
        const { back, replace } = useNavigate();

        const key = untrack(() => route().key);
        const restored = untrack(() => route().navigationKind === 'pop');
        const [pull, setPull] = createSignal(0);
        const [armed, setArmed] = createSignal(false);
        const [busy, setBusy] = createSignal(false);
        const [slide, setSlide] = createSignal(0);
        let root: HTMLElement | null = null;
        let release: (() => void) | null = null;
        let settle: (() => void) | null = null;

        /**
         * How far down this page is, read while it is still in the document.
         *
         * A teardown cannot ask the element where it is scrolled to, because by then it is not
         * anywhere. `<Routes>` plays a leave transition and this app always has one - `transitionFor`
         * in `App.ts` returns `page-fade` or `page-forward` and never null - so every navigation
         * takes the animated path, which is `removeChild` then `destroyComponent` then dispose. The
         * teardown runs last, against a detached element, and CSSOM View says an element with no box
         * reports `scrollTop` as zero. So the old save wrote 0 for every page on every navigation and
         * the restore then dutifully put every list back at the top.
         *
         * Nothing could see it: a page confidently scrolled to the top looks like any other, and
         * `jsdom` has no layout, so `scrollTop` there is an ordinary property that survives detachment.
         */
        let depth = 0;

        /** How far down the page is, told to the shell around it so its top bar can scroll away in step. */
        const publish = () => root?.parentElement?.style.setProperty('--page-y', `${ Math.max(0, root.scrollTop) }px`);
        const track = () =>
        {
            depth = root?.scrollTop ?? depth;
            publish();
        };
        const parent = createMemo(() => parentOf(match()));
        const leaving = createMemo(() => parent() !== undefined || shell.depth() > 0);
        const indicator = createMemo(() => busy() ? PULL_ARM : pull());
        const refresh = () =>
        {
            if (busy() || props.onRefresh === undefined)
            {
                return;
            }
            haptic('select');
            setBusy.set(true);
            props.onRefresh();
            settle?.();
            settle = runtime().clock.after(620, () => setBusy.set(false));
        };

        const exit = () =>
        {
            haptic('tick');
            leave({ back, replace }, shell.depth(), parent());
        };
        onMount(() => {
            if (root !== null)
            {
                depth = restored ? scrollMemory.take(key) ?? 0 : 0;
                root.scrollTop = depth;
                publish();
                root.addEventListener('scroll', track, { passive: true });

                release = attachGestures(root, {
                    rtl: () => locale.dir() === 'rtl',
                    refresh: props.onRefresh === undefined ? undefined : refresh,
                    back: device.posture() === 'phone' && leaving() ? exit : undefined,
                    onPull: (distance, ready) =>
                    {
                        if (ready && !armed())
                        {
                            haptic('tick');
                        }
                        setPull.set(distance);
                        setArmed.set(ready);
                    },
                    onSlide: (distance) => setSlide.set(distance)
                });
            }
            return () =>
            {
                root?.removeEventListener('scroll', track);
                release?.();
                settle?.();
                scrollMemory.save(key, depth);
            };
        });

        return h('div',
            {
                'data-route-focus': true,
                tabindex: '-1',
                ref: (element: HTMLDivElement) => root = element,
                class: () => [
            'page absolute inset-0 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] [--page-pad:1rem] sm:[--page-pad:1.5rem] lg:[--page-pad:2rem] bg-void',
            slide() > 0 ? '[translate:calc(var(--slide,0px)*var(--lead,1))_0] [box-shadow:var(--shadow-3)] [transition:none] rtl:[--lead:-1]' : '',
            // `--bar-room` keeps the first lines clear of the shell's top bar, which lies over the page.
            props.padded === false ? 'pt-[var(--bar-room,0px)]' : 'page-pad pb-8 pt-[calc(var(--page-pad)+var(--bar-room,0px))]',
            props.class ?? ''
        ].filter(Boolean).join(' '),
                style: () =>
                {
                    const slideNow = slide();
                    return slideNow > 0 ? `--slide:${ slideNow }px` : undefined;
                },
                'aria-label': () => props.label
            },
            Show({
                get when() { return props.onRefresh !== undefined && device.coarse(); },
                children: () => h('div',
                    {
                        class: 'sticky inset-bs-0 z-2 flex justify-center block-0 pointer-events-none [translate:0_calc(var(--pull,0)*1px-2.75rem)] opacity-[calc(var(--pull,0)/72)] [transition:translate_180ms_var(--ease-reveal),opacity_180ms_var(--ease-ui)]',
                        style: () => `--pull:${ indicator() }`,
                        'aria-hidden': () => !busy()
                    },
                    h('span',
                        {
                            class: () => [
                        'flex h-9 w-9 items-center justify-center rounded-full border border-line bg-lifted text-muted shadow-2 transition-colors duration-150',
                        armed() || busy() ? 'border-accent/60 text-accent' : ''
                    ].filter(Boolean).join(' ')
                        },
                        Show({
                            get when() { return busy(); },
                            fallback: () => Icon({
                                name: 'refresh',
                                get size() { return 17; },
                                class: 'rotate-[calc(var(--pull,0)*2.6deg)] motion-reduce:rotate-none'
                            }),
                            children: () => Spinner({ get size() { return 17; }, get label() { return locale.t('app.refreshing'); } })
                        })
                    )
                )
            }),
            h('div',
                {
                    class: () => [
            '@container mx-auto w-full min-w-0',
            props.fill === true ? 'flex h-full min-h-0 flex-col' : '',
            PAGE_WIDTH[props.width ?? 'full']
        ].filter(Boolean).join(' ')
                },
                () => props.children
            )
        );
    });
}
