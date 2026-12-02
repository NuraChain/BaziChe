import { createSignal, createMemo, onMount, h, Show, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { useDevice } from '../../../shared/stores/device.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Spinner from '../../../shared/ui/spinner.component.ts';
import { voiceClock } from './gist.ts';
import MediaRange from './media-range.component.ts';

/** What a press on the speed steps through, as a voice message's does. */
export const VIDEO_SPEEDS = [1, 1.5, 2] as const;

/** How long the controls stay over a playing video once nobody touches it. */
export const CONTROLS_MS = 2_500;

/** Seconds an arrow moves the place. */
const STEP = 5;

/** How far an arrow moves how loud it is. */
const LOUDER = 0.1;

/** The video playing now, so that another one started pauses it, one at a time as a thread's voice messages are. */
let sounding: HTMLVideoElement | null = null;

const BUTTON = 'flex shrink-0 cursor-pointer items-center justify-center rounded-full text-white hover:bg-white/15 focus-visible:outline-white';

/**
 * A video with controls of its own in place of the browser's: play and pause, where it is and how long
 * it is, how loud, how fast and full screen, each at a size a finger hits, with buffering and a failure
 * said where the picture is (the failure with Try again). It never plays by itself, and one started
 * pauses any other. In a bubble it is small and its corner opens it in the viewer, which draws it
 * large; the controls run left to right in every language and step aside while it plays untouched.
 */
export default function MediaPlayer(props: {
    url: string;
    label: string;

    /** Its length as its document says it, until the video says its own. */
    ms?: number;
    large?: boolean;

    /** Where to begin, in seconds, and whether to play at once: a video carried on into the viewer. */
    from?: number;
    playing?: boolean;

    /** Opens it in the viewer, from where it is and whether it was playing. */
    onOpen?: (at: number, playing: boolean) => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const device = useDevice();

        let root: HTMLElement | null = null;

        let video: HTMLVideoElement | null = null;

        let bar: HTMLElement | null = null;

        let middle: HTMLElement | null = null;

        let sleep: (() => void) | null = null;
        const [paused, setPaused] = createSignal(true);
        const [ended, setEnded] = createSignal(false);
        const [at, setAt] = createSignal(props.from ?? 0);
        const [length, setLength] = createSignal((props.ms ?? 0) / 1000);
        const [volume, setVolume] = createSignal(1);
        const [muted, setMuted] = createSignal(false);
        const [rate, setRate] = createSignal(1);
        const [waiting, setWaiting] = createSignal(false);
        const [failed, setFailed] = createSignal(false);
        const [awake, setAwake] = createSignal(true);
        const [focused, setFocused] = createSignal(false);
        const [full, setFull] = createSignal(false);
        const [scrub, setScrub] = createSignal(null as number | null);
        const large = createMemo(() => props.large === true);
        const opens = createMemo(() => props.onOpen !== undefined && !large());
        const place = createMemo(() =>
        {
            const scrubNow = scrub();
            return scrubNow === null ? at() : scrubNow * length();
        });
        const fraction = createMemo(() =>
        {
            const lengthNow = length();
            return lengthNow > 0 ? Math.min(1, place() / lengthNow) : 0;
        });
        const said = createMemo(() => voiceClock(place(), locale.n));
        const total = createMemo(() => voiceClock(length(), locale.n));
        const silent = createMemo(() => muted() || volume() === 0);
        const loud = createMemo(() => silent() ? 0 : volume());
        const shown = createMemo(() => paused() || failed() || awake() || focused() || scrub() !== null);
        const condition = createMemo(() => failed() ? 'failed' : (waiting() ? 'waiting' : (ended() ? 'ended' : (paused() ? 'paused' : 'playing'))));
        const offered = createMemo(() => paused() && !failed() && !waiting());
        const loading = createMemo(() => waiting() && !failed());
        const spoken = createMemo(() => ended() ? locale.t('chat.video.again') : locale.t('chat.video.play'));
        const speed = createMemo(() => `${ locale.n(rate()) }×`);
        const failure = createMemo(() => locale.t('chat.video.failed'));
        const retrying = createMemo(() => locale.t('common.retry'));
        const wide = createMemo(() => large() && !device.coarse());
        const rest = () =>
        {
            sleep?.();
            sleep = null;
        };

        /** The controls are shown, and step aside again once nobody has touched the video for a while. */
        const wake = () =>
        {
            setAwake.set(true);
            rest();
            sleep = runtime().clock.after(CONTROLS_MS, () =>
            {
                sleep = null;
                setAwake.set(false);
            });
        };

        const toggle = () =>
        {
            const element = video;

            if (element === null || failed())
            {
                return;
            }

            if (element.paused)
            {
                if (ended())
                {
                    element.currentTime = 0;
                }

                void Promise.resolve(element.play()).catch(() => undefined);
            }
            else
            {
                element.pause();
            }

            wake();
        };

        const seek = (seconds: number) =>
        {
            const element = video;

            if (element === null)
            {
                return;
            }

            const to = Math.max(0, Math.min(length(), seconds));

            element.currentTime = to;
            setAt.set(to);
            setEnded.set(false);
            wake();
        };

        const pick = (picked: number, done: boolean) =>
        {
            if (done)
            {
                setScrub.set(null);
                seek(picked * length());
            }
            else
            {
                setScrub.set(picked);
            }
        };

        const drop = () =>
        {
            setScrub.set(null);
        };

        const loudness = (picked: number) =>
        {
            const element = video;

            if (element !== null)
            {
                element.volume = picked;
                element.muted = picked === 0;
            }

            setVolume.set(picked);
            setMuted.set(picked === 0);
            wake();
        };

        const hush = () =>
        {
            const element = video;
            const quiet = !silent();

            if (element !== null)
            {
                element.muted = quiet;

                if (!quiet && element.volume === 0)
                {
                    element.volume = 1;
                    setVolume.set(1);
                }
            }

            setMuted.set(quiet);
            wake();
        };

        const faster = () =>
        {
            const next = VIDEO_SPEEDS[(VIDEO_SPEEDS.findIndex((one) => one === rate()) + 1) % VIDEO_SPEEDS.length];

            if (video !== null)
            {
                video.playbackRate = next;
            }

            setRate.set(next);
            wake();
        };

        const corner = () =>
        {
            if (opens())
            {
                const playing = !paused();
                const where = at();

                video?.pause();
                props.onOpen?.(where, playing);
                return;
            }

            if (document.fullscreenElement !== null && document.fullscreenElement !== undefined)
            {
                void Promise.resolve(document.exitFullscreen?.()).catch(() => undefined);
                return;
            }

            const element = root;
            const own = video as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;

            if (element?.requestFullscreen !== undefined)
            {
                void Promise.resolve(element.requestFullscreen()).catch(() => undefined);
            }
            else
            {
                own?.webkitEnterFullscreen?.();
            }
        };

        const retry = () =>
        {
            setFailed.set(false);
            setWaiting.set(false);
            video?.load();
        };

        /** A press on the picture plays or pauses it; a finger's first press on a playing video shows the controls instead. */
        const press = () =>
        {
            if (!device.coarse() || paused())
            {
                toggle();
                return;
            }

            if (awake())
            {
                rest();
                setAwake.set(false);
            }
            else
            {
                wake();
            }
        };

        const placeKeys = (event: KeyboardEvent) =>
        {
            const by: Record<string, number> = { ArrowLeft: -STEP, ArrowDown: -STEP, ArrowRight: STEP, ArrowUp: STEP, PageDown: -length() / 10, PageUp: length() / 10 };
            const to = event.key === 'Home' ? 0 : (event.key === 'End' ? length() : (event.key in by ? at() + by[event.key] : null));

            if (to !== null)
            {
                event.preventDefault();
                seek(to);
            }
        };

        const loudKeys = (event: KeyboardEvent) =>
        {
            const by: Record<string, number> = { ArrowLeft: -LOUDER, ArrowDown: -LOUDER, ArrowRight: LOUDER, ArrowUp: LOUDER };
            const to = event.key === 'Home' ? 0 : (event.key === 'End' ? 1 : (event.key in by ? loud() + by[event.key] : null));

            if (to !== null)
            {
                event.preventDefault();
                loudness(Math.round(Math.max(0, Math.min(1, to)) * 10) / 10);
            }
        };

        /** The player's own keys, wherever in it the keyboard is: what a range or a button took for itself is left to it. */
        const keys = (event: KeyboardEvent) =>
        {
            if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey)
            {
                return;
            }

            const pressable = event.target instanceof HTMLButtonElement;
            const act = (run: () => void) =>
            {
                event.preventDefault();
                run();
            };

            if (event.key === 'k' || (event.key === ' ' && !pressable))
            {
                act(toggle);
            }
            else if (event.key === 'm')
            {
                act(hush);
            }
            else if (event.key === 'f')
            {
                act(corner);
            }
            else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
            {
                act(() => seek(at() + (event.key === 'ArrowRight' ? STEP : -STEP)));
            }
        };

        const left = (event: FocusEvent) =>
        {
            if (!(event.relatedTarget instanceof Node) || root?.contains(event.relatedTarget) !== true)
            {
                setFocused.set(false);
            }
        };
        onMount(() => {
            const element = video;
            const host = root;

            if (element === null || host === null)
            {
                return;
            }

            const measure = () =>
            {
                if (Number.isFinite(element.duration) && element.duration > 0)
                {
                    setLength.set(element.duration);
                }
            };

            const heard: [string, () => void][] = [
                ['play', () =>
                {
                    if (sounding !== null && sounding !== element)
                    {
                        sounding.pause();
                    }

                    sounding = element;
                    setPaused.set(false);
                    setEnded.set(false);
                    wake();
                }],
                ['playing', () =>
                {
                    setWaiting.set(false);
                }],
                ['pause', () =>
                {
                    setPaused.set(true);
                }],
                ['ended', () =>
                {
                    setPaused.set(true);
                    setEnded.set(true);
                }],
                ['waiting', () =>
                {
                    setWaiting.set(true);
                }],
                ['canplay', () =>
                {
                    setWaiting.set(false);
                }],
                ['timeupdate', () =>
                {
                    setAt.set(element.currentTime);
                }],
                ['loadedmetadata', measure],
                ['durationchange', measure],
                ['volumechange', () =>
                {
                    setVolume.set(element.volume);
                    setMuted.set(element.muted);
                }],
                ['ratechange', () =>
                {
                    setRate.set(element.playbackRate);
                }],
                ['error', () =>
                {
                    setFailed.set(true);
                    setWaiting.set(false);
                    setPaused.set(true);
                }]
            ];

            for (const [type, listener] of heard)
            {
                element.addEventListener(type, listener);
            }

            const changed = () =>
            {
                setFull.set(document.fullscreenElement === host);
            };

            const away = (event: PointerEvent) =>
            {
                if (event.pointerType === 'mouse' && !paused())
                {
                    rest();
                    setAwake.set(false);
                }
            };

            // A press on the controls is theirs: never the start of the line's held press or its swipe.
            const stop = (event: PointerEvent) => event.stopPropagation();

            document.addEventListener('fullscreenchange', changed);
            host.addEventListener('pointerleave', away);
            bar?.addEventListener('pointerdown', stop);
            middle?.addEventListener('pointerdown', stop);

            if ((props.from ?? 0) > 0)
            {
                element.currentTime = props.from ?? 0;
            }

            if (props.playing === true)
            {
                void Promise.resolve(element.play()).catch(() => undefined);
            }

            return () =>
            {
                for (const [type, listener] of heard)
                {
                    element.removeEventListener(type, listener);
                }

                document.removeEventListener('fullscreenchange', changed);
                host.removeEventListener('pointerleave', away);
                bar?.removeEventListener('pointerdown', stop);
                middle?.removeEventListener('pointerdown', stop);
                rest();

                if (sounding === element)
                {
                    sounding = null;
                }

                element.pause();
            };
        });

        return h('div',
            {
                class: '@container absolute inset-0 overflow-hidden bg-black',
                role: 'group',
                'data-player': true,
                ref: (element: HTMLDivElement) => root = element,
                'aria-label': () => props.label,
                'data-state': () => condition(),
                onPointermove: wake,
                onFocusin: () => setFocused.set(true),
                onFocusout: left,
                onKeydown: keys
            },
            h('video',
                {
                    playsinline: true,
                    preload: 'metadata',
                    class: 'absolute inset-0 h-full w-full object-contain',
                    ref: (element: HTMLVideoElement) => video = element,
                    src: () => props.url
                }
            ),
            h('div', { class: 'absolute inset-0', 'aria-hidden': 'true', 'data-picture': true, onClick: press }),
            h('div',
                {
                    class: 'pointer-events-none absolute inset-0 z-10 flex items-center justify-center',
                    ref: (element: HTMLDivElement) => middle = element
                },
                Show({
                    get when() { return offered(); },
                    children: () => h('button',
                        {
                            type: 'button',
                            'data-big': true,
                            class: () => [
                                'pointer-events-auto flex cursor-pointer items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-transform duration-150 active:scale-95 motion-reduce:transition-none',
                                large() ? 'h-16 w-16' : 'h-12 w-12'
                            ].join(' '),
                            'aria-label': () => spoken(),
                            onClick: toggle
                        },
                        Icon({ name: 'play', get size() { return large() ? 28 : 22; } })
                    )
                }),
                Show({
                    get when() { return loading(); },
                    children: () => h('span',
                        {
                            class: 'flex h-12 w-12 items-center justify-center rounded-full bg-black/55 text-white',
                            role: 'status',
                            'aria-label': () => locale.t('common.loading')
                        },
                        Spinner({ get size() { return 22; } })
                    )
                }),
                Show({
                    get when() { return failed(); },
                    children: () => h('span',
                        {
                            class: 'pointer-events-auto flex max-w-[16rem] flex-col items-center gap-2 rounded-tile bg-black/70 px-3 py-2.5 text-center text-ui-xs text-white',
                            role: 'alert',
                            'data-failed': true
                        },
                        Icon({ name: 'alert', get size() { return 18; } }),
                        () => failure(),
                        h('button',
                            {
                                type: 'button',
                                class: 'cursor-pointer rounded-full px-3 py-1 font-semibold underline-offset-2 hover:underline coarse:min-h-11',
                                'data-retry': true,
                                onClick: retry
                            },
                            () => retrying()
                        )
                    )
                })
            ),
            h('div',
                {
                    dir: 'ltr',
                    'data-bar': true,
                    ref: (element: HTMLDivElement) => bar = element,
                    class: () => [
                        'pointer-events-none absolute inset-x-0 bottom-0 flex flex-col bg-gradient-to-t from-black/75 to-transparent px-1.5 pb-1 pt-6 text-white transition-opacity duration-200 motion-reduce:transition-none',
                        shown() ? 'opacity-100' : 'opacity-0'
                    ].join(' '),
                    'data-shown': () => shown() ? 'true' : 'false'
                },
                MediaRange({
                    get class() { return shown() ? 'pointer-events-auto mx-1.5' : 'mx-1.5'; },
                    get value() { return fraction(); },
                    get label() { return locale.t('chat.video.place'); },
                    get valueText() { return locale.t('chat.video.at', { at: said(), total: total() }); },
                    get now() { return Math.round(place()); },
                    get max() { return Math.round(length()); },
                    get onPick() { return pick; },
                    get onDrop() { return drop; },
                    get onKey() { return placeKeys; }
                }),
                h('div',
                    {
                        'data-row': true,
                        class: () => shown()
                            ? 'pointer-events-auto flex items-center gap-0.5'
                            : 'flex items-center gap-0.5'
                    },
                    h('button',
                        {
                            type: 'button',
                            'data-toggle': true,
                            class: () => `${ BUTTON } h-8 w-8 coarse:h-11 coarse:w-11`,
                            'aria-label': () => paused() ? spoken() : locale.t('chat.video.pause'),
                            onClick: toggle
                        },
                        Icon({ get name() { return paused() ? 'play' : 'pause'; }, get size() { return 18; } })
                    ),
                    h('span',
                        { class: 'whitespace-nowrap px-1 text-ui-2xs font-medium tabular-nums', 'data-clock': true },
                        () => said(),
                        ' / ',
                        () => total()
                    ),
                    h('span', { class: 'flex-1' }),
                    h('button',
                        {
                            type: 'button',
                            'data-speed': true,
                            class: () => [
                                BUTTON,
                                'h-8 min-w-8 px-1.5 text-ui-2xs font-semibold tabular-nums coarse:h-11 coarse:min-w-11',
                                large() ? '' : 'hidden @[15rem]:flex'
                            ].join(' '),
                            'aria-label': () => locale.t('chat.video.speed', { rate: speed() }),
                            onClick: faster
                        },
                        () => speed()
                    ),
                    h('button',
                        {
                            type: 'button',
                            'data-mute': true,
                            class: () => [
                                BUTTON,
                                'h-8 w-8 coarse:h-11 coarse:w-11',
                                large() ? '' : 'hidden @[12rem]:flex'
                            ].join(' '),
                            'aria-label': () => silent() ? locale.t('chat.video.unmute') : locale.t('chat.video.mute'),
                            'aria-pressed': () => silent() ? 'true' : 'false',
                            onClick: hush
                        },
                        Icon({ get name() { return silent() ? 'sound-off' : 'sound'; }, get size() { return 18; } })
                    ),
                    Show({
                        get when() { return wide(); },
                        children: () => MediaRange({
                            class: 'w-20',
                            get value() { return loud(); },
                            get label() { return locale.t('chat.video.volume'); },
                            get valueText() { return locale.n(loud(), { style: 'percent' }); },
                            get now() { return Math.round(loud() * 100); },
                            get max() { return 100; },
                            onPick: (picked) => loudness(picked),
                            get onKey() { return loudKeys; }
                        })
                    }),
                    h('button',
                        {
                            type: 'button',
                            'data-corner': true,
                            class: () => `${ BUTTON } h-8 w-8 coarse:h-11 coarse:w-11`,
                            'aria-label': () => opens()
                                ? locale.t('chat.video.open')
                                : full() ? locale.t('chat.video.leaveFullScreen') : locale.t('chat.video.fullScreen'),
                            onClick: corner
                        },
                        Icon({
                            get name() { return opens() ? 'expand' : full() ? 'fullscreen-exit' : 'fullscreen'; },
                            get size() { return 18; }
                        })
                    )
                )
            )
        );
    });
}
