import { Portal, untrack, createMemo, onMount, createEffect, h, For, Show, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import type { IconName } from '../../../shared/icons/registry.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { createDrag } from '../../../shared/lib/swipe.ts';
import { usePeople } from '../stores/people.store.ts';
import { useDevice } from '../../../shared/stores/device.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay, type OverlayEntry } from '../../../shared/stores/overlay.store.ts';
import { useToasts, type Toast, type ToastKind } from '../../../shared/stores/toasts.store.ts';
import Avatar from '../../../shared/ui/avatar.ts';
import Spinner from '../../../shared/ui/spinner.ts';

const ICON: Record<ToastKind, IconName> = {
    info: 'info',
    success: 'check-circle',
    warning: 'alert',
    error: 'error-circle',
    live: 'zap',
    pending: 'clock'
};

const TONE: Record<ToastKind, string> = {
    info: 'text-muted',
    success: 'text-win',
    warning: 'text-gold',
    error: 'text-danger',
    live: 'text-live',
    pending: 'text-accent'
};

const BAR: Record<ToastKind, string> = {
    info: 'bg-muted',
    success: 'bg-win',
    warning: 'bg-gold',
    error: 'bg-danger',
    live: 'bg-live',
    pending: 'bg-accent'
};

const sheeted = (entries: OverlayEntry[], phone: boolean) =>
    entries.some((entry) => entry.phase !== 'closing' && (entry.kind === 'sheet' || (entry.kind === 'auto' && phone)));

/**
 * Why a toast pauses, and every way it has to start again.
 *
 * It stops for a pointer resting on it and for FOCUS landing on it - a keyboard reaches the action
 * and close buttons too, and somebody reading with the keyboard needs the countdown to stop for the
 * same reason somebody reading with a mouse does. `focusin`/`focusout` rather than `focus`/`blur`,
 * because only those bubble up from the buttons inside.
 *
 * Starting again is the half that went wrong. `onPointerUp` returns early when no drag was active,
 * and a pointer that is CANCELLED - a scroll taking over, the browser stealing it - never reaches
 * that handler at all, while `onPointerDown` had already paused. The toast then sat on screen for
 * good, waiting for a resume that was never coming. `resume` is idempotent, so saying it twice costs
 * nothing and missing it once costs the toast its whole life.
 */
export default function ToastHost()
{
    return componentScope(() =>
    {
        const toasts = useToasts();
        const locale = useLocale();
        const device = useDevice();
        const people = usePeople();
        const overlay = useOverlay();
        const placement = createMemo(() => toasts.lifted() || sheeted(overlay.items(), device.posture() === 'phone') ? 'top' : 'bottom');
        /**
         * One drag recogniser per toast on screen - and only per toast on screen.
         *
         * Toast ids come from a counter that only ever goes up and this host is mounted for the whole
         * session, so a map that is only ever written to is a map that grows for as long as the tab is
         * open. Nothing fails; it is simply a slow accumulation nobody would ever see, which is exactly
         * why it needs a rule rather than a memory.
         */
        const drags = new Map<string, ReturnType<typeof createDrag>>();

        const dragFor = (id: string) =>
        {
            const existing = drags.get(id);
            if (existing !== undefined)
            {
                return existing;
            }
            const made = createDrag({ threshold: 56, velocity: 0.5, axis: 'y' });
            drags.set(id, made);
            return made;
        };

        let region: HTMLElement | null = null;

        let before: HTMLElement | null = null;

        const back = () =>
        {
            const target = before;

            before = null;

            if (target !== null && target.isConnected)
            {
                target.focus();
            }
        };
        onMount(() => {
            const reach = (event: KeyboardEvent) =>
            {
                if (!event.altKey || event.ctrlKey || event.metaKey || event.code !== 'KeyT' || region === null)
                {
                    return;
                }

                const newest = [...region.querySelectorAll<HTMLElement>('[data-toast]')].at(-1);

                if (newest === undefined)
                {
                    return;
                }

                event.preventDefault();
                before = document.activeElement instanceof HTMLElement && !newest.contains(document.activeElement) ? document.activeElement : before;
                (newest.querySelector<HTMLElement>('button') ?? newest).focus();
            };

            document.addEventListener('keydown', reach);

            return () =>
            {
                document.removeEventListener('keydown', reach);
                drags.clear();
            };
        });
        const items = createMemo(() => toasts.items());
        createEffect(() => {
            const alive = new Set(items().map((toast) => toast.id));
            for (const id of [...drags.keys()])
            {
                if (!alive.has(id))
                {
                    drags.delete(id);
                }
            }
        });
        const queued = createMemo(() => toasts.queued());
        const held = (toast: Toast) => !Number.isFinite(toast.duration);

        return Portal({
            children: () => h('div',
                {
                    class: 'fixed inset-x-0 z-(--z-toast) flex flex-col items-center gap-2 px-3 pointer-events-none data-[placement=bottom]:inset-be-[calc(var(--nav-room)+0.75rem)] data-[placement=top]:inset-bs-[calc(env(safe-area-inset-top,0px)+0.75rem)] data-[placement=top]:flex-col-reverse rail:data-[placement=bottom]:inset-be-4 rail:data-[placement=bottom]:items-end rail:data-[placement=bottom]:px-4 sidebar:data-[placement=bottom]:inset-be-4 sidebar:data-[placement=bottom]:items-end sidebar:data-[placement=bottom]:px-4',
                    role: 'region',
                    'aria-keyshortcuts': 'Alt+T',
                    'aria-live': 'polite',
                    'data-placement': () => placement(),
                    'data-posture': () => device.posture(),
                    'aria-label': () => locale.t('toast.region'),
                    ref: (element: HTMLDivElement) => region = element
                },
                For({
                    get each() { return items(); },
                    key: (toast) => toast.id,
                    children: (toast) => h('div',
                        {
                            class: 'pointer-events-auto relative flex inline-full max-inline-[26rem] items-center gap-2.5 overflow-hidden rounded-panel border border-line bg-lifted py-2 pr-2 pl-3 [box-shadow:var(--shadow-3)] touch-pan-x [translate:0_var(--swipe,0px)] animate-toast-in before:absolute before:inset-y-0 before:start-0 before:inline-[3px] before:bg-(--toast-tone,var(--accent)) data-[kind=success]:[--toast-tone:var(--live)] data-[kind=live]:[--toast-tone:var(--live)] data-[kind=error]:[--toast-tone:var(--danger)] data-[kind=warning]:[--toast-tone:var(--gold)]',
                            'data-toast': true,
                            tabindex: '-1',
                            'data-kind': () => toast().kind,
                            role: () => toast().kind === 'error' ? 'alert' : 'status',
                            'aria-live': () => toast().kind === 'error' ? 'assertive' : 'polite',
                            ref: (element: HTMLDivElement) => element.style.setProperty('--swipe', '0px'),
                            onPointerenter: (event: PointerEvent) => event.pointerType === 'mouse'
                                ? toasts.pause(toast().id)
                                : undefined,
                            onPointerleave: (event: PointerEvent) => event.pointerType === 'mouse'
                                ? toasts.resume(toast().id)
                                : undefined,
                            onFocusin: () => toasts.pause(toast().id),
                            onFocusout: () => toasts.resume(toast().id),
                            onKeydown: (event: KeyboardEvent) =>
                            {
                                if (event.key !== 'Escape' || !toast().dismissible)
                                {
                                    return;
                                }
                                event.preventDefault();
                                event.stopPropagation();
                                toasts.dismiss(toast().id);
                                back();
                            },
                            onPointerdown: (event: PointerEvent) =>
                            {
                                // A press on the close or action button is a tap, not a swipe: capturing it here
                                // would send its click to the toast instead, and the button would do nothing.
                                if (!device.coarse() || !toast().dismissible || (event.target as Element).closest('button') !== null)
                                {
                                    return;
                                }
                                (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
                                toasts.pause(toast().id);
                                dragFor(toast().id).start(event.clientX, event.clientY, runtime().clock.now());
                            },
                            onPointermove: (event: PointerEvent) =>
                            {
                                const drag = drags.get(toast().id);
                                if (drag === undefined || !drag.active())
                                {
                                    return;
                                }
                                const frame = drag.move(event.clientX, event.clientY, runtime().clock.now());
                                (event.currentTarget as HTMLElement).style.setProperty('--swipe', `${ frame.offset }px`);
                            },
                            onPointerup: (event: PointerEvent) =>
                            {
                                const drag = drags.get(toast().id);
                                if (drag === undefined || !drag.active())
                                {
                                    return;
                                }
                                const frame = drag.end(runtime().clock.now());
                                (event.currentTarget as HTMLElement).style.setProperty('--swipe', '0px');
                                if (frame.dismiss)
                                {
                                    toasts.dismiss(toast().id);
                                    return;
                                }
                                toasts.resume(toast().id);
                            },
                            onPointercancel: (event: PointerEvent) =>
                            {
                                drags.get(toast().id)?.end(runtime().clock.now());
                                (event.currentTarget as HTMLElement).style.setProperty('--swipe', '0px');
                                toasts.resume(toast().id);
                            }
                        },
                        h('span', { 'aria-hidden': 'true', class: () => [ 'shrink-0', TONE[toast().kind] ].join(' ') },
                            Show({
                                get when() { return toast().avatar; },
                                fallback: () => Show({
                                    get when() { return toast().kind === 'pending'; },
                                    fallback: () => Icon({
                                        get name()
                                        {
                                            const toastNow = toast();
                                            return toastNow.icon ?? ICON[toastNow.kind];
                                        },
                                        get size() { return 18; }
                                    }),
                                    children: () => Spinner({ get size() { return 18; } })
                                }),
                                children: (face) => Avatar({ get person() { return people.byHandle(face()) ?? null; }, size: 'sm' })
                            })
                        ),
                        h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                            h('span', { class: 'text-ui-base text-text' }, () => toast().text),
                            Show({
                                get when() { return toast().detail; },
                                children: (detail) => h('span', { class: 'truncate text-ui-xs text-muted' },
                                    () => detail()
                                )
                            })
                        ),
                        Show({
                            get when() { return toast().action; },
                            children: (action) => h('button',
                                {
                                    type: 'button',
                                    class: 'flex shrink-0 cursor-pointer items-center rounded-control px-2 py-1 text-ui-sm font-bold text-accent hover:bg-accent/10 coarse:min-h-11 coarse:px-3',
                                    onClick: () =>
                                    {
                                        action().run();
                                        if (action().keepOpen !== true)
                                        {
                                            toasts.dismiss(toast().id);
                                            back();
                                        }
                                    }
                                },
                                () => action().label
                            )
                        }),
                        Show({
                            get when()
                            {
                                const toastNow = toast();
                                return toastNow.dismissible ? toastNow.id : null;
                            },
                            children: (closing) => h('button',
                                {
                                    type: 'button',
                                    class: 'flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-control text-faint hover:bg-field hover:text-text coarse:h-11 coarse:w-11',
                                    'aria-label': () => locale.t('toast.dismiss'),
                                    onClick: () =>
                                    {
                                        toasts.dismiss(closing());
                                        back();
                                    }
                                },
                                Icon({ name: 'close', get size() { return 15; } })
                            )
                        }),
                        Show({
                            get when() { return !held(toast()); },
                            children: () => h('span',
                                { class: 'absolute inset-x-0 inset-be-0 block-[2px] bg-line/60', 'aria-hidden': 'true' },
                                For({
                                    get each() { return [toast()]; },
                                    key: (one) => `${ one.id }:${ one.kind }:${ one.duration }`,
                                    children: (one) => h('span',
                                        {
                                            class: () =>
                                            {
                                                const oneNow = one();
                                                return [
                                                    'block block-full origin-left rtl:origin-right [animation:toast-bar_var(--left)_linear_forwards]',
                                                    oneNow.paused ? '[animation-play-state:paused]' : '',
                                                    BAR[oneNow.kind]
                                                ].join(' ');
                                            },
                                            style: () => untrack(() =>
                                            {
                                                const oneNow = one();
                                                return `--from: ${ (1 - toasts.progress(oneNow.id, runtime().clock.now())).toFixed(4) }; --left: ${ Math.round(oneNow.remaining) }ms`;
                                            })
                                        }
                                    )
                                })
                            )
                        })
                    )
                }),
                Show({
                    get when() { return queued() > 0; },
                    children: () => h('p',
                        {
                            class: 'pointer-events-auto rounded-control border border-line bg-field px-2.5 py-1 text-ui-2xs font-semibold text-muted shadow-1'
                        },
                        () => locale.t('toast.more', { count: locale.n(queued()) })
                    )
                })
            )
        });
    });
}
