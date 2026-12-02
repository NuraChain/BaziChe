import { createSignal, createMemo, createEffect, onMount, h, Show, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import { readyAudio, voiceAudio, type VoiceAudio } from '../../calls/lib/voice-audio.ts';
import { liveWave, WAVE_HEIGHT, WAVE_WIDTH, wavePath } from '../lib/voice-note.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useVoicePlayer, VOICE_TICK_MS } from '../../calls/stores/voice-player.store.ts';
import { useVoiceRecorder } from '../../calls/stores/voice-recorder.store.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import Spinner from '../../../shared/ui/spinner.component.ts';
import { voiceClock } from './gist.ts';
import VoiceWave from './voice-wave.component.ts';

/** A place this close to the end plays from the start. */
const AT_END = 0.25;

/**
 * The composer's row while a room holds a recording: delete, the time and the bars of what the
 * microphone hears, pause and send while it records; paused, what was said so far to hear and move
 * through, record more, and send. The middle runs left to right in every language, as a timeline does.
 */
export default function VoiceRecorder(props: { room: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const recorder = useVoiceRecorder();
        const player = useVoicePlayer();

        let row: HTMLElement | null = null;

        let audio: VoiceAudio | null = null;

        let unlisten: (() => void) | null = null;

        let loaded: string | null = null;

        let ticking: (() => void) | null = null;
        const [hearing, setHearing] = createSignal(false);
        const [heardAt, setHeardAt] = createSignal(0);
        const [scrub, setScrub] = createSignal(null as number | null);
        const take = createMemo(() => recorder.take(props.room));
        const phase = createMemo(() => take()?.phase ?? 'asking');
        const asking = createMemo(() => phase() === 'asking');
        const recording = createMemo(() => phase() === 'recording');
        const sending = createMemo(() => phase() === 'sending');
        const paused = createMemo(() => phase() === 'paused' || sending());
        const more = createMemo(() => phase() === 'paused' && take()?.closed !== true);
        const preview = createMemo(() => take()?.preview ?? null);
        const opening = createMemo(() => preview() === null);
        const elapsed = createMemo(() => take()?.elapsed ?? 0);
        const live = createMemo(() => wavePath(liveWave(take()?.levels ?? [])));
        const length = createMemo(() => (preview()?.ms ?? elapsed()) / 1000);
        const total = createMemo(() => voiceClock(Math.round(length()), locale.n));
        const clock = createMemo(() => { const scrubNow = scrub(); const heardAtNow = heardAt(); return paused()
            ? (scrubNow === null ? (hearing() || heardAtNow > 0 ? voiceClock(heardAtNow, locale.n) : total()) : voiceClock(scrubNow * length(), locale.n))
            : voiceClock(elapsed() / 1000, locale.n); });
        const said = createMemo(() => asking() ? locale.t('chat.voice.asking') : (recording() ? locale.t('chat.voice.recording') : (phase() === 'paused' ? locale.t('chat.voice.paused', { time: total() }) : '')));
        const still = () =>
        {
            ticking?.();
            ticking = null;
        };

        const element = () =>
        {
            if (audio !== null)
            {
                return audio;
            }

            const made = voiceAudio();
            const on = (type: string, listener: () => void) =>
            {
                made.addEventListener(type, listener);
                return () => made.removeEventListener(type, listener);
            };
            const read = () =>
            {
                setHeardAt.set(made.currentTime);
            };
            const offs = [
                on('playing', () =>
                {
                    setHearing.set(true);
                    still();
                    ticking = runtime().clock.every(VOICE_TICK_MS, read);
                }),
                on('pause', () =>
                {
                    read();
                    still();
                    setHearing.set(false);
                }),
                on('ended', () =>
                {
                    still();
                    setHearing.set(false);
                    setHeardAt.set(0);
                })
            ];

            unlisten = () => offs.forEach((off) => off());
            audio = made;
            return made;
        };

        /** Lets go of the preview's audio: what was said has changed, or the row is going. */
        const unload = () =>
        {
            still();
            setHearing.set(false);
            setHeardAt.set(0);

            if (audio !== null && loaded !== null)
            {
                audio.pause();
                audio.removeAttribute('src');
                audio.load();
            }

            loaded = null;
        };

        const hear = async (from: number) =>
        {
            const shown = preview();

            if (shown === null)
            {
                return;
            }

            player.stop();

            const made = element();

            if (loaded !== shown.url)
            {
                loaded = shown.url;
                made.src = shown.url;

                if (!await readyAudio(made) || loaded !== shown.url)
                {
                    return;
                }
            }

            made.currentTime = from >= length() - AT_END ? 0 : from;
            await made.play().catch(() => undefined);
        };

        const toggle = () =>
        {
            if (hearing())
            {
                audio?.pause();
                return;
            }

            void hear(heardAt());
        };

        const seek = (seconds: number, pressed: boolean) =>
        {
            if (pressed)
            {
                void hear(seconds);
                return;
            }

            setHeardAt.set(seconds);

            if (audio !== null && loaded !== null)
            {
                audio.currentTime = seconds;
            }
        };
        createEffect(() => {
            if ((preview()?.url ?? null) !== loaded && loaded !== null)
            {
                unload();
            }
        });
        createEffect(() => {
            if (player.playing())
            {
                audio?.pause();
            }
        });
        onMount(() => {
            if (row !== null && (document.activeElement === null || document.activeElement === document.body))
            {
                row.focus({ preventScroll: true });
            }

            return () =>
            {
                unload();
                unlisten?.();
            };
        });

        return h('div',
            {
                class: 'flex items-center gap-0.5 p-1 outline-none',
                role: 'group',
                tabindex: '-1',
                ref: (element: HTMLDivElement) => row = element,
                'aria-label': () => locale.t('chat.voice.recorder'),
                'data-recorder': () => phase()
            },
            IconButton({
                icon: 'trash',
                get label() { return locale.t('chat.voice.discard'); },
                variant: 'ghost',
                class: 'rounded-full! text-danger hover:text-danger',
                get disabled() { return sending(); },
                onClick: () => recorder.discard(props.room)
            }),
            h('div', { class: 'flex h-10 min-w-0 flex-1 items-center gap-2 px-1.5', dir: 'ltr' },
                Show({
                    get when() { return asking(); },
                    children: () => h('span',
                        { class: 'flex min-w-0 items-center gap-2 text-ui-sm text-muted', dir: () => locale.dir() },
                        Spinner({ get size() { return 16; }, class: 'shrink-0' }),
                        h('span', { class: 'truncate' }, () => said())
                    )
                }),
                Show({
                    get when() { return recording(); },
                    children: () => h('span', { class: 'flex min-w-0 flex-1 items-center gap-2' },
                        h('span',
                            {
                                class: 'h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-danger motion-reduce:animate-none',
                                'aria-hidden': 'true'
                            }
                        ),
                        h('span', { class: 'shrink-0 text-ui-sm tabular-nums text-text', 'data-clock': true },
                            () => clock()
                        ),
                        h('svg',
                            {
                                class: 'block h-6 min-w-0 flex-1 text-danger/80',
                                preserveAspectRatio: 'none',
                                'aria-hidden': 'true',
                                'data-live': true,
                                viewBox: () => `0 0 ${ WAVE_WIDTH } ${ WAVE_HEIGHT }`
                            },
                            h('path',
                                {
                                    fill: 'none',
                                    stroke: 'currentColor',
                                    'stroke-width': '2',
                                    'stroke-linecap': 'round',
                                    'vector-effect': 'non-scaling-stroke',
                                    d: () => live()
                                }
                            )
                        )
                    )
                }),
                Show({
                    get when() { return paused(); },
                    children: () => h('span', { class: 'flex min-w-0 flex-1 items-center gap-2' },
                        h('button',
                            {
                                type: 'button',
                                class: 'flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent-fill text-accent-ink disabled:cursor-default disabled:opacity-60 coarse:h-11 coarse:w-11',
                                'aria-label': () => locale.t(
                                    hearing() ? 'chat.voice.previewPause' : 'chat.voice.previewPlay'
                                ),
                                disabled: () => opening() || sending(),
                                'data-preview': () => hearing() ? 'playing' : 'paused',
                                onClick: toggle
                            },
                            Show({
                                get when() { return opening(); },
                                fallback: () => Icon({
                                    get name() { return hearing() ? 'pause' : 'play'; },
                                    get size() { return 15; },
                                    class: 'fill-current'
                                }),
                                children: () => Spinner({ get size() { return 16; } })
                            })
                        ),
                        h('span', { class: 'min-w-0 flex-1' },
                            VoiceWave({
                                get levels() { return preview()?.wave ?? []; },
                                get played()
                                {
                                    const lengthNow = length();
                                    return lengthNow > 0 ? Math.min(1, heardAt() / lengthNow) : 0;
                                },
                                get length() { return length(); },
                                get place() { return heardAt(); },
                                get disabled() { return opening() || sending(); },
                                get label() { return locale.t('chat.voice.seek'); },
                                get valueText() { return locale.t('chat.voice.at', { at: clock(), total: total() }); },
                                get onSeek() { return seek; },
                                onScrub: (fraction) => setScrub.set(fraction)
                            })
                        ),
                        h('span', { class: 'shrink-0 text-ui-xs tabular-nums text-muted', 'data-clock': true },
                            () => clock()
                        )
                    )
                })
            ),
            Show({
                get when() { return recording(); },
                children: () => IconButton({
                    icon: 'pause',
                    get label() { return locale.t('chat.voice.pauseRecording'); },
                    variant: 'ghost',
                    class: 'rounded-full! text-muted hover:text-text',
                    onClick: () => void recorder.pause(props.room)
                })
            }),
            Show({
                get when() { return more(); },
                children: () => IconButton({
                    icon: 'voice',
                    get label() { return locale.t('chat.voice.resume'); },
                    variant: 'ghost',
                    class: 'rounded-full! text-danger hover:text-danger',
                    onClick: () => recorder.resume(props.room)
                })
            }),
            IconButton({
                icon: 'send',
                flip: true,
                get label() { return locale.t('chat.voice.send'); },
                variant: 'primary',
                class: 'rounded-full!',
                get disabled() { return asking() || sending(); },
                onClick: () => void recorder.send(props.room)
            }),
            h('span', { class: 'sr-only', 'aria-live': 'polite' }, () => said())
        );
    });
}
