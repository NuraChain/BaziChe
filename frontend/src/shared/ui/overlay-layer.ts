import { Dynamic, untrack, createSignal, createMemo, onMount, h, Show, componentScope } from 'azerothjs';

import { firstTabbable, focusQuietly } from '../lib/focus.ts';
import { haptic } from '../lib/haptics.ts';
import { motion } from '../lib/motion.ts';
import { runtime } from '../lib/runtime.ts';
import { settleIndex } from '../lib/snap.ts';
import { createDrag } from '../lib/swipe.ts';
import { useDevice } from '../stores/device.store.ts';
import { useLocale } from '../i18n/locale.store.ts';
import { useOverlay, type OverlayEntry } from '../stores/overlay.store.ts';
import { OVERLAY_HIDDEN, OVERLAY_PANEL, OVERLAY_RESTING, OVERLAY_SCRIM } from './overlay-classes.ts';
import { asDynamic } from '../lib/dynamic.ts';

const HALF = 0.46;

export const CARRIED_FROM = 4;

const origins = new WeakMap<Element, () => HTMLElement | null>();

export default function OverlayLayer(props: { entry: OverlayEntry })
{
    return componentScope(() =>
    {
        const overlay = useOverlay();
        const device = useDevice();
        const locale = useLocale();

        const kind = untrack(() => (props.entry.kind === 'auto' ? (device.posture() === 'phone' ? 'sheet' : 'modal') : props.entry.kind));

        const drag = createDrag({ threshold: 96, velocity: 0.6, allowNegative: true });
        const [detent, setDetent] = createSignal(0);
        let panel: HTMLElement | null = null;
        let body: HTMLElement | null = null;
        let returnTo: HTMLElement | null = null;
        let before: () => HTMLElement | null = () => null;
        let points: number[] = [];
        let carried = false;

        const origin = () => (returnTo !== null && returnTo.isConnected ? returnTo : before());
        const hidden = createMemo(() => props.entry.phase === 'opening' || props.entry.phase === 'closing');
        const stops = (height: number): number[] =>
            (height >= device.height() * 0.6 ? [0, Math.round(height * HALF), height] : [0, height]);

        const paint = (offset: number | null) =>
        {
            if (panel === null)
            {
                return;
            }
            panel.style.transition = offset === null ? '' : 'none';
            panel.style.transform = offset === null ? '' : `translateY(${ Math.max(0, offset) }px)`;
        };

        const settleAt = (index: number, from: number | null) =>
        {
            if (index === points.length - 1)
            {
                paint(null);
                props.entry.props.close();
                return;
            }

            haptic('tick');
            const to = points[index];

            if (from === null || panel === null || device.reducedMotion())
            {
                paint(null);
                setDetent.set(to);
                return;
            }

            const moving = panel;
            void motion()
                .then((kit) => kit.settle(moving, Math.max(0, from), to))
                .catch(() => undefined)
                .then(() =>
                {
                    moving.style.transform = `translateY(${ to }px)`;
                    setDetent.set(to);
                    requestAnimationFrame(() => paint(null));
                });
        };
        onMount(() => {
            const within = document.activeElement?.closest('[role="dialog"]') ?? null;

            returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
            before = (within === null ? undefined : origins.get(within)) ?? before;
            requestAnimationFrame(() => overlay.opened(props.entry.id));
            if (panel !== null)
            {
                origins.set(panel, origin);
                focusQuietly(firstTabbable(body ?? panel) ?? panel);
            }
            return () => queueMicrotask(() => focusQuietly(origin()));
        });

        return h('div',
            {
                class: 'absolute inset-0 pointer-events-auto',
                'data-overlay-layer': () => props.entry.id,
                'data-kind': kind
            },
            h('div',
                {
                    class: () => [ OVERLAY_SCRIM, hidden() && kind !== 'popover' ? 'opacity-0' : '' ].filter(Boolean).join(' '),
                    onClick: () => props.entry.dismissible ? props.entry.props.close() : undefined
                }
            ),
            h('div',
                {
                    role: 'dialog',
                    'aria-modal': 'true',
                    tabindex: '-1',
                    ref: (element: HTMLDivElement) => panel = element,
                    'aria-label': () => props.entry.label,
                    class: () => [ OVERLAY_PANEL[kind], hidden() ? OVERLAY_HIDDEN[kind] : OVERLAY_RESTING[kind] ].filter(Boolean).join(' '),
                    style: () =>
                    {
                        const detentNow = detent();
                        return detentNow > 0 ? `--detent:${ detentNow }px` : undefined;
                    },
                    onTransitionend: (event: TransitionEvent) =>
                    {
                        if (event.target === panel && props.entry.phase === 'closing')
                        {
                            overlay.settle(props.entry.id);
                        }
                    }
                },
                Show({
                    get when() { return kind === 'sheet'; },
                    children: () => h('button',
                        {
                            type: 'button',
                            class: 'touch-none flex shrink-0 cursor-grab justify-center pt-2.5 pb-1',
                            'aria-label': () => locale.t('overlay.handle'),
                            onClick: () =>
                            {
                                if (carried)
                                {
                                    carried = false;
                                    return;
                                }
                                if (props.entry.dismissible)
                                {
                                    props.entry.props.close();
                                }
                            },
                            onPointerdown: (event: PointerEvent) =>
                            {
                                carried = false;
                                (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
                                void motion();
                                points = stops(panel?.offsetHeight ?? 0);
                                drag.start(event.clientX, event.clientY, runtime().clock.now());
                                paint(detent());
                            },
                            onPointermove: (event: PointerEvent) =>
                            {
                                if (!drag.active())
                                {
                                    return;
                                }
                                const frame = drag.move(event.clientX, event.clientY, runtime().clock.now());
                                paint(detent() + frame.offset);
                            },
                            onPointerup: () =>
                            {
                                if (!drag.active())
                                {
                                    return;
                                }
                                const frame = drag.end(runtime().clock.now());
                                const index = settleIndex(detent() + frame.offset, drag.speed(), points);
                                carried = Math.abs(frame.offset) >= CARRIED_FROM;
                                settleAt(props.entry.dismissible ? index : Math.min(index, points.length - 2), detent() + frame.offset);
                            },
                            onPointercancel: () =>
                            {
                                drag.end(runtime().clock.now());
                                paint(null);
                            }
                        },
                        h('span', { class: 'h-1.5 w-10 rounded-full bg-line-strong', 'aria-hidden': 'true' })
                    )
                }),
                /*
                 * A flex column, so a sheet whose root is `min-h-0 flex-col` is held to the panel's
                 * height and its own inner list scrolls under a pinned header. As a plain block the
                 * root grew to its full length, the inner list never overflowed, and its
                 * `overscroll-contain` swallowed the wheel and the swipe, so the rules sheet did not
                 * scroll at all. A root without `min-h-0` keeps its content height and this body
                 * scrolls it as before.
                 */
                h('div',
                    {
                        'data-body': true,
                        ref: (element: HTMLDivElement) => body = element,
                        class: () => kind === 'full'
                            ? 'flex min-block-0 flex-1 flex-col overflow-hidden'
                            : 'flex min-block-0 flex-col overflow-y-auto overscroll-contain [touch-action:pan-y]'
                    },
                    Dynamic({ component: () => asDynamic(props.entry.component), get props() { return props.entry.props; } })
                )
            )
        );
    });
}
