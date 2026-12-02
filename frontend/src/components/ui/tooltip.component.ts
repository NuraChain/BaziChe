import { Portal, type Child, createSignal, createMemo, onMount, h, Show, componentScope } from 'azerothjs';

import { boxOf, place, type Placed, type Side } from '../../lib/anchor.ts';
import { runtime } from '../../lib/runtime.ts';
import { useDevice } from '../../stores/device.store.ts';
import { useLocale } from '../../stores/locale.store.ts';

/**
 * The bubble takes its direction from the LABEL, not from the page.
 *
 * It is portalled to `.anchor-root`, which sits under the document and inherits `rtl` on a Persian
 * page - so a Latin label went into an RTL box. `dir="auto"` on the bubble is the rule a chat
 * message and a display name already follow, and the case it exists for is the wallet address:
 * *Whose device is that?* asks somebody to compare `0xf39F...` out of band, and an address whose
 * `0x` renders at the far end is an address nobody can compare.
 *
 * The PLACEMENT was already both-ways - `place()` is handed `rtl` from the locale, so the bubble
 * flips and shifts against the right edge on a Persian page. It is the text inside that was not.
 */
let openTooltip: (() => void) | null = null;

const PADDING = 10;

export default function Tooltip(props: {
    label: string;
    children?: Child;
    side?: Side;
    delay?: number;
    id?: string;
    class?: string;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const device = useDevice();
        const [shown, setShown] = createSignal(false);
        const [placed, setPlaced] = createSignal(false);
        const [at, setAt] = createSignal({ x: 0, y: 0, side: 'top', align: 'center', arrow: 12 } as Placed);
        let host: HTMLElement | null = null;
        let bubble: HTMLElement | null = null;
        let cancel: (() => void) | null = null;
        const tipId = createMemo(() => props.id ?? `tip-${ props.label.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase() }`);
        const settle = () =>
        {
            const container = bubble?.parentElement ?? null;
            if (host === null || bubble === null || container === null)
            {
                return;
            }
            setAt.set(place(
                boxOf(host),
                boxOf(bubble),
                { width: container.clientWidth, height: container.clientHeight },
                { side: props.side ?? 'top', gap: 8, padding: PADDING, rtl: locale.dir() === 'rtl', keepInView: true }
            ));
            setPlaced.set(true);
        };

        /**
         * The scroll and resize watch, held only while this tooltip is actually on screen.
         *
         * It used to be armed in `mount` for every instance. The listeners exist to HIDE a visible
         * tooltip when the page moves under it - so for the overwhelming majority of tooltips, which are
         * not showing, they had nothing to do. And `IconButton` wraps every icon-only control in a
         * `Tooltip`, with `capture: true` so the handler runs for a scroll of ANY scrollable element:
         * scrolling the chat thread ran one hide-a-hidden-tooltip callback per icon button on screen,
         * per scroll event.
         *
         * Released on hide as well as on teardown, so it lives exactly as long as the thing it serves.
         */
        let watching: (() => void) | null = null;

        const unwatch = () =>
        {
            watching?.();
            watching = null;
        };

        const hide = () =>
        {
            cancel?.();
            cancel = null;
            setShown.set(false);
            setPlaced.set(false);
            unwatch();
            if (openTooltip === hide)
            {
                openTooltip = null;
            }
        };

        const watch = () =>
        {
            if (watching !== null)
            {
                return;
            }

            const onMoved = () => hide();
            window.addEventListener('scroll', onMoved, true);
            window.addEventListener('resize', onMoved, { passive: true });

            watching = () =>
            {
                window.removeEventListener('scroll', onMoved, true);
                window.removeEventListener('resize', onMoved);
            };
        };

        /**
         * Nothing to say is not a reason to open an empty box.
         *
         * A caller that wraps something whose tooltip is OPTIONAL - `Badge` does - passes the empty
         * string when there is none, and without this guard the host still armed every handler and
         * flashed a bubble with no text in it on hover. The alternative was making each such caller
         * duplicate its markup in a `<Show>` and its `fallback`, which is two copies of one element.
         */
        const show = (immediate: boolean) =>
        {
            if (shown() || props.label === '')
            {
                return;
            }
            openTooltip?.();
            openTooltip = hide;
            cancel?.();
            cancel = null;
            if (immediate)
            {
                setShown.set(true);
                watch();
                requestAnimationFrame(settle);
                return;
            }
            cancel = runtime().clock.after(props.delay ?? 350, () =>
            {
                cancel = null;
                setShown.set(true);
                watch();
                requestAnimationFrame(settle);
            });
        };

        /**
         * A tooltip belongs to a KEYBOARD focus, not to every focus.
         *
         * `onFocusIn` fires for a programmatic `.focus()` too, and every sheet in this product moves
         * focus to its close button as it opens - so each one opened with the word "Close" floating over
         * its own first paragraph, which on the table sheet covered the sentence saying who can sit
         * down, and nothing failed, because a tooltip in the wrong place breaks no check.
         *
         * `:focus-visible` is the browser's own answer to "did a person tab here", so it shows for a
         * keyboard user - who needs the name and cannot hover for it - and stays quiet for focus the
         * page moved itself. Wrapped because `matches` throws on a selector an engine does not know,
         * and a tooltip must not be the thing that breaks a render; an engine without it shows the
         * tooltip as before.
         */
        const tabbedTo = (target: EventTarget | null) =>
        {
            if (!(target instanceof Element))
            {
                return false;
            }

            try
            {
                return target.matches(':focus-visible');
            }
            catch
            {
                return true;
            }
        };
        onMount(() => {
            return () => hide();
        });

        return h('span',
            {
                ref: (element: HTMLSpanElement) => host = element,
                class: () => [ 'inline-flex shrink-0', props.class ?? '' ].filter(Boolean).join(' '),
                'aria-describedby': () => shown() ? tipId() : undefined,
                onPointerenter: (event: PointerEvent) => event.pointerType === 'mouse' ? show(false) : undefined,
                onPointerleave: () => hide(),
                onPointerdown: () => device.coarse() ? undefined : hide(),
                onFocusin: (event: FocusEvent) => tabbedTo(event.target) ? show(true) : undefined,
                onFocusout: () => hide(),
                onKeydown: (event: KeyboardEvent) => event.key === 'Escape' ? hide() : undefined,
                onContextmenu: (event: PointerEvent) =>
                {
                    if (device.coarse())
                    {
                        event.preventDefault();
                        show(true);
                    }
                }
            },
            () => props.children,
            Show({
                get when() { return shown(); },
                children: () => Portal({
                    children: () => h('div',
                        {
                            class: 'anchor-root fixed inset-0 z-(--z-anchor) pointer-events-none',
                            style: () => `--tooltip-padding: ${ PADDING }px`
                        },
                        h('div',
                            {
                                role: 'tooltip',
                                dir: 'auto',
                                class: 'tooltip absolute left-(--x) top-(--y) inline-max max-inline-[min(--spacing(72),calc(100%_-_2_*_var(--tooltip-padding)))] wrap-anywhere rounded-control border border-line bg-lifted px-2 py-1.25 text-[12px] leading-[1.35] font-semibold text-text [box-shadow:var(--shadow-2)] pointer-events-none opacity-0 data-[placed=true]:[animation:tooltip-in_120ms_var(--ease-ui)_both] motion-reduce:data-[placed=true]:[animation-duration:0.01ms]',
                                ref: (element: HTMLDivElement) => bubble = element,
                                id: () => tipId(),
                                'data-side': () => at().side,
                                'data-placed': () => placed() ? 'true' : 'false',
                                style: () =>
                                {
                                    const atNow = at();
                                    return `--x: ${ atNow.x }px; --y: ${ atNow.y }px; --arrow: ${ atNow.arrow }px`;
                                }
                            },
                            () => props.label
                        )
                    )
                })
            })
        );
    });
}
