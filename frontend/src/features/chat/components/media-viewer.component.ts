import { untrack, createSignal, createMemo, createEffect, onMount, h, For, Show, componentScope } from 'azerothjs';

import type { Message } from '../data/chat.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { AT_REST, doubled, fitted, held, panBy, zoomAt, type Frame, type Point, type Size } from '../../../shared/lib/zoom.ts';
import { useDevice } from '../../../shared/stores/device.store.ts';
import { useFileLoads } from '../stores/file-loads.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import RichText from './rich-text.component.ts';
import ViewerMedia from './viewer-media.component.ts';

/** How far across a finger goes before it takes the viewer to the next or the previous. */
export const SWIPE = 60;

/** How far down a drag goes before it closes the viewer. */
export const DISMISS = 100;

/** Two presses this close in time and place are one double press. */
export const DOUBLE_MS = 300;

const DOUBLE_PX = 24;

/** How far a key zooms. */
const KEY_ZOOM = 1.5;

const BUTTON = 'flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-white hover:bg-white/15 focus-visible:outline-white coarse:h-11 coarse:w-11';

/** A photo or a video the viewer can show: one this browser opened, with a picture or a film in it. */
const viewable = (message: Message) => message.kind === 'file' && message.file !== undefined && message.file.as !== 'file' && message.locked === undefined;

interface Gesture
{
    kind: 'pan' | 'swipe' | 'pinch';
    x: number;
    y: number;
    frame: Frame;
    spread: number;
    middle: Point;
}

/**
 * A photo or a video over the conversation, the whole window (MS-D24): its original, fetched then
 * with how much has come; a photo zoomed by the wheel, a pinch, a double press or the keys, up to four
 * times, and moved while zoomed; the next and the previous of the room's photos and videos by the
 * arrows, a swipe or the buttons beside it, in the order the page reads; who sent it, when, its
 * caption and Download; closed by Escape, a press beside it or a drag down, the keyboard going back
 * where it was. A video plays in it with its player, large. The photos either side are fetched as it
 * opens on one, and what it fetched and never showed is let go when it closes.
 */
export default function MediaViewer(props: OverlayProps & {
    start: Message;

    /** The thread it was opened from, whose photos and videos it walks. */
    list: () => readonly Message[];

    /** Reads photos and videos older than the list holds into it, answering whether there may be more (MS-D24: the room's, as the gallery lists them). */
    older?: () => Promise<boolean>;

    /** A video carried on from its bubble: where it was, and whether it was playing. */
    from?: number;
    playing?: boolean;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const loads = useFileLoads();
        const people = usePeople();
        const device = useDevice();

        let stage: HTMLElement | null = null;

        let gesture: Gesture | null = null;

        let moved = false;

        let tapped: { at: number; x: number; y: number } | null = null;

        const pointers = new Map<number, { x: number; y: number }>();

        /** What this viewer began fetching, and what it showed: the first and not the second is let go as it closes. */
        const began = new Map<string, Message>();

        const seen = new Set<string>();
        const [current, setCurrent] = createSignal(props.start.id);
        const [frame, setFrame] = createSignal(AT_REST as Frame);
        const [drift, setDrift] = createSignal({ x: 0, y: 0 });
        const [room, setRoom] = createSignal({ w: 0, h: 0 } as Size);
        const [handed, setHanded] = createSignal(true);
        /** Whether the thread it opened from holds the one pressed: a post anywhere else is shown alone. */
        const walking = untrack(() => props.list().some((one) => one.id === props.start.id));
        const items = createMemo(() => walking
            ? [...props.list().filter(viewable)].sort((a, b) => (a.at - b.at) || (a.id < b.id ? -1 : 1))
            : [props.start]);
        const index = createMemo(() => items().findIndex((one) => one.id === current()));
        const message = createMemo(() =>
        {
            const indexNow = index();
            return indexNow < 0 ? null : items()[indexNow];
        });
        const shownOne = createMemo(() =>
        {
            const messageNow = message();
            return messageNow === null ? [] : [messageNow];
        });
        const file = createMemo(() => message()?.file ?? null);
        const photo = createMemo(() => file()?.as === 'photo');
        const state = createMemo(() =>
        {
            const messageNow = message();
            return messageNow === null ? null : loads.stateOf(messageNow);
        });
        const url = createMemo(() =>
        {
            const stateNow = state();
            return stateNow !== null && stateNow.at === 'ready' ? stateNow.url : '';
        });
        const ready = createMemo(() => url() !== '');
        const size = createMemo(() =>
        {
            const fileNow = file();
            return fitted({ w: fileNow?.w ?? 16, h: fileNow?.h ?? 9 }, room());
        });
        const zoomable = createMemo(() => ready() && photo());
        const transform = createMemo(() =>
        {
            const frameNow = frame();
            const driftNow = drift();
            return `translate(${ frameNow.x + driftNow.x }px, ${ frameNow.y + driftNow.y }px) scale(${ frameNow.scale })`;
        });
        const dimmed = createMemo(() =>
        {
            const driftNow = drift();
            return driftNow.y > 0 ? Math.max(0.35, 1 - driftNow.y / (DISMISS * 4)) : 1;
        });
        const rtl = createMemo(() => locale.dir() === 'rtl');
        /** Whether there may be older ones than the first, and whether they are being read. */
        const [more, setMore] = createSignal(props.older !== undefined);
        const [reaching, setReaching] = createSignal(false);
        const first = createMemo(() => index() <= 0 && !more());
        const last = createMemo(() =>
        {
            const indexNow = index();
            return indexNow < 0 || indexNow >= items().length - 1;
        });
        const beside = createMemo(() => !device.coarse());
        const sender = createMemo(() => (() =>
        {
            if (message() === null)
            {
                return '';
            }

            const person = people.byHandle(message()!.from);

            return person === null ? message()!.from : locale.text(person.displayName);
        })());
        const when = createMemo(() =>
        {
            const messageNow = message();
            return messageNow === null ? '' : locale.date(messageNow.at, { dateStyle: 'medium', timeStyle: 'short' });
        });
        const count = createMemo(() => locale.t('chat.viewer.count', { at: index() + 1, count: items().length }));
        const caption = createMemo(() => message()?.text ?? '');
        const captioned = createMemo(() => caption().trim() !== '');
        const saving = createMemo(() =>
        {
            const fileNow = file();
            return fileNow === null ? '' : locale.t('chat.file.save', { name: fileNow.name });
        });
        const name = createMemo(() => file()?.name ?? '');
        const fetch = (one: Message | undefined) =>
        {
            if (one !== undefined && loads.ensure(one))
            {
                began.set(one.id, one);
            }
        };

        // The one shown is fetched, and the photos either side of it, so the next is there when it is asked for.
        createEffect(() => {
            const shown = message();
            const at = index();
            const all = items();

            if (shown === null)
            {
                return;
            }

            untrack(() =>
            {
                seen.add(shown.id);
                fetch(shown);

                for (const near of [all[at - 1], all[at + 1]])
                {
                    if (near?.file?.as === 'photo')
                    {
                        fetch(near);
                    }
                }
            });
        });
        // The one shown was taken away (deleted, or it ran out): there is nothing here to look at.
        createEffect(() => {
            if (index() < 0)
            {
                untrack(() => props.close());
            }
        });
        const go = (step: number) =>
        {
            const next = items()[index() + step];

            if (next !== undefined)
            {
                setCurrent.set(next.id);
                setFrame.set(AT_REST);
                setDrift.set({ x: 0, y: 0 });
                setHanded.set(false);
                return;
            }

            if (step < 0 && more() && !reaching() && props.older !== undefined)
            {
                setReaching.set(true);
                void props.older()
                    .then((still) =>
                    {
                        setMore.set(still);

                        if (items()[index() - 1] !== undefined)
                        {
                            go(-1);
                        }
                    })
                    .catch(() => undefined)
                    .finally(() => setReaching.set(false));
            }
        };

        /** The next one is the way the page reads: to the right for a reader of English, to the left for one of Persian. */
        const toward = (right: boolean) => go(right !== rtl() ? 1 : -1);

        const local = (x: number, y: number) =>
        {
            const box = stage?.getBoundingClientRect();

            return box === undefined ? { x: 0, y: 0 } : { x: x - box.left - box.width / 2, y: y - box.top - box.height / 2 };
        };

        const measure = () =>
        {
            const box = stage?.getBoundingClientRect();

            if (box !== undefined)
            {
                setRoom.set({ w: box.width, h: box.height });
                setFrame.set(held(frame(), size(), room()));
            }
        };

        const zoom = (factor: number, point: Point) =>
        {
            if (zoomable())
            {
                setFrame.set(zoomAt(frame(), factor, point, size(), room()));
            }
        };

        const spread = () =>
        {
            const [a, b] = [...pointers.values()];

            return Math.hypot(a.x - b.x, a.y - b.y);
        };

        const middle = () =>
        {
            const [a, b] = [...pointers.values()];

            return local((a.x + b.x) / 2, (a.y + b.y) / 2);
        };

        const down = (event: PointerEvent) =>
        {
            const target = event.target instanceof Element ? event.target : null;

            if ((event.pointerType === 'mouse' && event.button !== 0) || target?.closest('button, a') !== null && target?.closest('button, a') !== undefined)
            {
                return;
            }

            pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
            stage?.setPointerCapture?.(event.pointerId);

            if (pointers.size === 2 && zoomable())
            {
                gesture = { kind: 'pinch', x: 0, y: 0, frame: frame(), spread: spread(), middle: middle() };
                moved = true;
                return;
            }

            if (pointers.size === 1)
            {
                gesture = { kind: frame().scale > 1 ? 'pan' : 'swipe', x: event.clientX, y: event.clientY, frame: frame(), spread: 0, middle: { x: 0, y: 0 } };
                moved = false;
            }
        };

        const move = (event: PointerEvent) =>
        {
            if (!pointers.has(event.pointerId) || gesture === null)
            {
                return;
            }

            pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

            if (gesture.kind === 'pinch' && pointers.size === 2)
            {
                const now = middle();
                const scaled = zoomAt(gesture.frame, spread() / Math.max(1, gesture.spread), gesture.middle, size(), room());

                setFrame.set(panBy(scaled, now.x - gesture.middle.x, now.y - gesture.middle.y, size(), room()));
                return;
            }

            const dx = event.clientX - gesture.x;
            const dy = event.clientY - gesture.y;

            moved = moved || Math.abs(dx) + Math.abs(dy) > 6;

            if (gesture.kind === 'pan')
            {
                setFrame.set(panBy(gesture.frame, dx, dy, size(), room()));
            }
            else if (gesture.kind === 'swipe')
            {
                setDrift.set(Math.abs(dx) >= Math.abs(dy) ? { x: dx, y: 0 } : { x: 0, y: Math.max(0, dy) });
            }
        };

        /** A press that did not move: twice in one place is a double press on a photo; once beside the picture closes. */
        const tap = (event: PointerEvent) =>
        {
            const target = event.target instanceof Element ? event.target : null;
            const onMedia = target?.closest('[data-media]') !== null && target?.closest('[data-media]') !== undefined;
            const now = runtime().clock.now();

            if (event.pointerType !== 'mouse' && onMedia && zoomable() && tapped !== null && now - tapped.at <= DOUBLE_MS && Math.hypot(event.clientX - tapped.x, event.clientY - tapped.y) <= DOUBLE_PX)
            {
                tapped = null;
                setFrame.set(doubled(frame(), local(event.clientX, event.clientY), size(), room()));
                return;
            }

            tapped = { at: now, x: event.clientX, y: event.clientY };

            if (!onMedia)
            {
                props.close();
            }
        };

        const up = (event: PointerEvent) =>
        {
            if (!pointers.delete(event.pointerId) || gesture === null)
            {
                return;
            }

            const ended = gesture;

            if (ended.kind === 'pinch')
            {
                const left = [...pointers.values()][0];

                gesture = left === undefined ? null : { kind: 'pan', x: left.x, y: left.y, frame: frame(), spread: 0, middle: { x: 0, y: 0 } };
                return;
            }

            gesture = null;

            if (ended.kind === 'swipe')
            {
                const across = drift().x;
                const down = drift().y;

                setDrift.set({ x: 0, y: 0 });

                if (across <= -SWIPE || across >= SWIPE)
                {
                    toward(across < 0);
                    return;
                }

                if (down >= DISMISS)
                {
                    props.close();
                    return;
                }
            }

            if (!moved)
            {
                tap(event);
            }
        };

        const cancel = (event: PointerEvent) =>
        {
            pointers.delete(event.pointerId);
            gesture = null;
            setDrift.set({ x: 0, y: 0 });
        };

        const wheel = (event: WheelEvent) =>
        {
            if (!zoomable())
            {
                return;
            }

            event.preventDefault();
            zoom(Math.exp(-event.deltaY * 0.002), local(event.clientX, event.clientY));
        };

        const twice = (event: MouseEvent) =>
        {
            const target = event.target instanceof Element ? event.target : null;

            if (zoomable() && target?.closest('[data-media]') !== null && target?.closest('[data-media]') !== undefined)
            {
                setFrame.set(doubled(frame(), local(event.clientX, event.clientY), size(), room()));
            }
        };

        const keys = (event: KeyboardEvent) =>
        {
            if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey)
            {
                return;
            }

            const act = (run: () => void) =>
            {
                event.preventDefault();
                run();
            };

            if (event.key === 'ArrowRight' || event.key === 'ArrowLeft')
            {
                act(() => toward(event.key === 'ArrowRight'));
            }
            else if (zoomable() && (event.key === '+' || event.key === '='))
            {
                act(() => zoom(KEY_ZOOM, { x: 0, y: 0 }));
            }
            else if (zoomable() && event.key === '-')
            {
                act(() => zoom(1 / KEY_ZOOM, { x: 0, y: 0 }));
            }
            else if (zoomable() && event.key === '0')
            {
                act(() => setFrame.set(AT_REST));
            }
        };
        onMount(() => {
            const host = stage;

            if (host === null)
            {
                return;
            }

            measure();

            const watch = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;

            watch?.observe(host);
            window.addEventListener('resize', measure);
            host.addEventListener('pointerdown', down);
            host.addEventListener('pointermove', move);
            host.addEventListener('pointerup', up);
            host.addEventListener('pointercancel', cancel);
            host.addEventListener('wheel', wheel, { passive: false });
            host.addEventListener('dblclick', twice);

            return () =>
            {
                watch?.disconnect();
                window.removeEventListener('resize', measure);
                host.removeEventListener('pointerdown', down);
                host.removeEventListener('pointermove', move);
                host.removeEventListener('pointerup', up);
                host.removeEventListener('pointercancel', cancel);
                host.removeEventListener('wheel', wheel);
                host.removeEventListener('dblclick', twice);

                for (const [id, one] of began)
                {
                    if (!seen.has(id))
                    {
                        loads.forget(one);
                    }
                }
            };
        });

        return h('div',
            {
                class: 'flex h-full w-full flex-col text-white outline-none',
                tabindex: '-1',
                'data-viewer': true,
                onKeydown: keys,
                style: () => `background-color: rgb(0 0 0 / ${ dimmed() })`
            },
            h('header', { class: 'flex shrink-0 items-center gap-2 px-2 pb-1 pt-2', 'data-top': true },
                h('button',
                    {
                        type: 'button',
                        'data-close': true,
                        class: BUTTON,
                        'aria-label': () => locale.t('chat.file.close'),
                        onClick: () => props.close()
                    },
                    Icon({ name: 'close', get size() { return 20; } })
                ),
                h('div', { class: 'min-w-0 flex-1' },
                    h('p', { class: 'truncate text-ui-sm font-semibold', dir: 'auto', 'data-sender': true },
                        () => sender()
                    ),
                    h('p', { class: 'truncate text-ui-2xs text-white/70', 'data-when': true }, () => when())
                ),
                h('span',
                    {
                        class: 'shrink-0 px-1 text-ui-xs font-medium tabular-nums text-white/80',
                        'aria-live': 'polite',
                        'data-count': true
                    },
                    () => count()
                ),
                h('a',
                    {
                        'data-save': true,
                        href: () => ready() ? url() : undefined,
                        download: () => name(),
                        class: () => [ BUTTON, ready() ? '' : 'pointer-events-none opacity-40' ].filter(Boolean).join(' '),
                        'aria-label': () => saving(),
                        'aria-disabled': () => ready() ? undefined : 'true'
                    },
                    Icon({ name: 'download', get size() { return 20; } })
                )
            ),
            h('div',
                {
                    class: 'relative min-h-0 flex-1 touch-none select-none overflow-hidden',
                    'data-stage': true,
                    ref: (element: HTMLDivElement) => stage = element
                },
                For({
                    get each() { return shownOne(); },
                    key: (one) => one.id,
                    children: (one) => h('div', { class: 'absolute inset-0', 'data-shown': () => one().id },
                        ViewerMedia({
                            get message() { return one(); },
                            get size() { return size(); },
                            get transform() { return transform(); },
                            get from() { return handed() ? props.from : undefined; },
                            get playing() { return handed() ? props.playing : undefined; }
                        })
                    )
                }),
                Show({
                    get when() { return beside() && !first(); },
                    children: () => h('button',
                        {
                            type: 'button',
                            'data-previous': true,
                            class: () => [
                                BUTTON,
                                'absolute top-1/2 -translate-y-1/2 bg-black/40',
                                rtl() ? 'right-2' : 'left-2'
                            ].join(' '),
                            'aria-label': () => locale.t('chat.viewer.previous'),
                            onClick: () => go(-1)
                        },
                        Icon({
                            get name() { return rtl() ? 'chevron-right' : 'chevron-left'; },
                            get size() { return 22; }
                        })
                    )
                }),
                Show({
                    get when() { return beside() && !last(); },
                    children: () => h('button',
                        {
                            type: 'button',
                            'data-next': true,
                            class: () => [
                                BUTTON,
                                'absolute top-1/2 -translate-y-1/2 bg-black/40',
                                rtl() ? 'left-2' : 'right-2'
                            ].join(' '),
                            'aria-label': () => locale.t('chat.viewer.next'),
                            onClick: () => go(1)
                        },
                        Icon({
                            get name() { return rtl() ? 'chevron-left' : 'chevron-right'; },
                            get size() { return 22; }
                        })
                    )
                })
            ),
            Show({
                get when() { return captioned(); },
                children: () => h('div',
                    {
                        class: 'max-h-[30dvh] shrink-0 overflow-y-auto px-4 pb-3 pt-2 text-ui-sm',
                        dir: 'auto',
                        'data-caption': true
                    },
                    RichText({ get text() { return caption(); } })
                )
            })
        );
    });
}
