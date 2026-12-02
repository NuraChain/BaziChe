import { createSignal, createMemo, onMount, h, Show, componentScope } from 'azerothjs';

import type { VoiceBody } from '../../features/chat/lib/body.ts';
import { NOT_SUPPORTED, readyAudio, voiceAudio, type VoiceAudio } from '../../features/calls/lib/voice-audio.ts';
import { decodeWave, openAudio, seekable, sniffAudio } from '../../features/chat/lib/voice-note.ts';
import { runtime } from '../../lib/runtime.ts';
import { VoiceFileError, voiceFiles } from '../../features/calls/services/voice-files.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import { VOICE_TICK_MS, type VoiceFault } from '../../features/calls/stores/voice-player.store.ts';
import { voiceClock } from '../../features/chat/components/gist.ts';
import VoiceWave from '../../features/chat/components/voice-wave.component.ts';
import IconButton from '../../shared/ui/icon-button.component.ts';
import Spinner from '../../shared/ui/spinner.component.ts';

/** A place this close to the end plays from the start. */
const AT_END = 0.25;

/**
 * A reported voice message, played for the staff from the file its report keeps and opened here under
 * the key its disclosed document carries. Its own audio element, so nothing of a reader's player is
 * asked. It runs left to right in every language, as every voice message does.
 */
export default function ReportVoice(props: { report: string; voice: VoiceBody['voice'] })
{
    return componentScope(() =>
    {
        const locale = useLocale();

        let audio: VoiceAudio | null = null;

        let address: string | null = null;

        let unlisten: (() => void) | null = null;

        let ticking: (() => void) | null = null;
        const [opening, setOpening] = createSignal(false);
        const [ready, setReady] = createSignal(false);
        const [hearing, setHearing] = createSignal(false);
        const [heardAt, setHeardAt] = createSignal(0);
        const [scrub, setScrub] = createSignal(null as number | null);
        const [measured, setMeasured] = createSignal(null as number | null);
        const [fault, setFault] = createSignal(null as VoiceFault | null);
        const levels = createMemo(() => decodeWave(props.voice.wave) ?? []);
        const length = createMemo(() => measured() ?? props.voice.ms / 1000);
        const total = createMemo(() => voiceClock(Math.round(length()), locale.n));
        const clock = createMemo(() => { const scrubNow = scrub(); const heardAtNow = heardAt(); return scrubNow === null
            ? (hearing() || heardAtNow > 0 ? voiceClock(heardAtNow, locale.n) : total())
            : voiceClock(scrubNow * length(), locale.n); });
        const played = createMemo(() =>
        {
            const lengthNow = length();
            return lengthNow > 0 ? Math.min(1, heardAt() / lengthNow) : 0;
        });
        const label = createMemo(() => hearing() ? locale.t('chat.voice.pause') : locale.t('chat.voice.play', { time: total() }));
        const faulted = createMemo(() => fault() !== null);
        const alarming = createMemo(() => fault() === 'tampered');
        const said = createMemo(() =>
        {
            const faultNow = fault();
            return faultNow === null ? '' : locale.t(`chat.voice.${ faultNow }`);
        });
        const retry = createMemo(() => fault() === 'failed');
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

        /** The file fetched, opened under its key and handed to the element, or what kept it from being. */
        const open = async () =>
        {
            setOpening.set(true);
            setFault.set(null);

            try
            {
                const plain = await openAudio(await voiceFiles().reported(props.report), props.voice.key, props.voice.iv, props.voice.id);

                if (plain === null)
                {
                    setFault.set('tampered');
                    return false;
                }

                const type = sniffAudio(plain);
                const made = element();

                if (type === null)
                {
                    setFault.set('unplayable');
                    return false;
                }

                if (made.canPlayType(type) === '')
                {
                    setFault.set('unsupported');
                    return false;
                }

                address = URL.createObjectURL(new Blob([seekable(plain) as BlobPart], { type }));
                made.src = address;

                if (!await readyAudio(made))
                {
                    setFault.set(made.error?.code === NOT_SUPPORTED ? 'unsupported' : 'unplayable');
                    return false;
                }

                setMeasured.set(Number.isFinite(made.duration) && made.duration > 0 ? made.duration : null);
                setReady.set(true);
                return true;
            }
            catch (error)
            {
                setFault.set(error instanceof VoiceFileError && error.failure === 'voice-missing' ? 'gone' : 'failed');
                return false;
            }
            finally
            {
                setOpening.set(false);
            }
        };

        const hear = async (from: number) =>
        {
            if (!ready() && !await open())
            {
                return;
            }

            const made = element();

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

            if (audio !== null && ready())
            {
                audio.currentTime = seconds;
            }
        };
        onMount(() => {
            return () =>
            {
                still();
                unlisten?.();

                if (audio !== null && address !== null)
                {
                    audio.pause();
                    audio.removeAttribute('src');
                    audio.load();
                }

                if (address !== null)
                {
                    URL.revokeObjectURL(address);
                }
            };
        });

        return h('div', { class: 'flex flex-col gap-2' },
            h('div',
                {
                    class: 'flex items-center gap-2.5 rounded-tile border-s-2 border-accent bg-sunk px-3 py-2',
                    dir: 'ltr',
                    role: 'group',
                    'data-report-voice': true,
                    'aria-label': () => locale.t('chat.voice.label', { time: total() })
                },
                IconButton({
                    get icon() { return hearing() ? 'pause' : 'play'; },
                    get label() { return label(); },
                    variant: 'primary',
                    class: 'rounded-full!',
                    get disabled() { return opening() || alarming(); },
                    get onClick() { return toggle; }
                }),
                h('span', { class: 'min-w-0 flex-1' },
                    VoiceWave({
                        get levels() { return levels(); },
                        get played() { return played(); },
                        get length() { return length(); },
                        get place() { return heardAt(); },
                        get disabled() { return opening() || alarming(); },
                        get label() { return locale.t('chat.voice.seek'); },
                        get valueText() { return locale.t('chat.voice.at', { at: clock(), total: total() }); },
                        get onSeek() { return seek; },
                        onScrub: (fraction) => setScrub.set(fraction)
                    })
                ),
                Show({
                    get when() { return opening(); },
                    fallback: () => h('span',
                        {
                            class: 'shrink-0 text-ui-xs tabular-nums text-muted',
                            'data-clock': true,
                            'data-playing': () => hearing() ? 'true' : 'false'
                        },
                        () => clock()
                    ),
                    children: () => Spinner({ get size() { return 16; }, class: 'shrink-0' })
                })
            ),
            Show({
                get when() { return faulted(); },
                children: () => h('p',
                    {
                        class: () => [
                            'flex flex-wrap items-center gap-x-2 text-ui-sm',
                            alarming() ? 'text-danger' : 'text-muted'
                        ].join(' '),
                        role: () => alarming() ? 'alert' : 'status',
                        'data-fault': () => fault() ?? ''
                    },
                    h('span', {}, () => said()),
                    Show({
                        get when() { return retry(); },
                        children: () => h('button',
                            {
                                type: 'button',
                                class: 'relative cursor-pointer font-semibold text-accent underline-offset-2 hover:underline coarse:before:absolute coarse:before:-inset-x-1 coarse:before:-inset-y-3.5',
                                onClick: () => void hear(heardAt())
                            },
                            () => locale.t('common.retry')
                        )
                    })
                )
            })
        );
    });
}
