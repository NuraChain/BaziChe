import { createSignal, createMemo, h, Show, componentScope } from 'azerothjs';

import type { Message } from '../data/chat.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useChat } from '../stores/chat.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useVoicePlayer, type VoiceFault } from '../../calls/stores/voice-player.store.ts';
import Spinner from '../../../shared/ui/spinner.component.ts';
import { voiceClock } from './gist.ts';
import VoiceWave from './voice-wave.component.ts';

const FAULTS: Record<VoiceFault, MessageKey> = {
    gone: 'chat.voice.gone',
    failed: 'chat.voice.failed',
    tampered: 'chat.voice.tampered',
    unplayable: 'chat.voice.unplayable',
    unsupported: 'chat.voice.unsupported'
};

/**
 * A voice message in its bubble: play, the waveform its sender's recording made, where it is and how
 * long, whether it has been played, and while it plays its speed. A press or a drag along the waveform
 * plays it from there. It runs left to right in every language, as media controls do, in the reader's
 * own digits.
 */
export default function VoiceNote(props: {
    message: Message;
    mine: boolean;

    /** The bubble's time, kept room for at the end of the lower line. */
    reserve: string;
    trail: boolean;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const chat = useChat();
        const player = useVoicePlayer();
        const [scrub, setScrub] = createSignal(null as number | null);
        const mine = createMemo(() => props.mine);
        const levels = createMemo(() => props.message.voice?.wave ?? []);
        const active = createMemo(() => player.isCurrent(props.message.id));
        const condition = createMemo(() => player.stateOf(props.message.id));
        const loading = createMemo(() => condition() === 'loading');
        const fault = createMemo(() =>
        {
            const conditionNow = condition();
            return conditionNow === null || conditionNow === 'loading' ? null : conditionNow;
        });
        const faulted = createMemo(() => fault() !== null);
        const retry = createMemo(() => fault() === 'failed');
        const broken = createMemo(() => faulted() && !retry());
        const alarming = createMemo(() => fault() === 'tampered');
        const playing = createMemo(() => active() && player.playing());
        const length = createMemo(() => player.lengthOf(props.message));
        const place = createMemo(() => active() ? player.at() : player.keptOf(props.message.id));
        const played = createMemo(() =>
        {
            const lengthNow = length();
            return lengthNow > 0 ? Math.min(1, place() / lengthNow) : 0;
        });
        const total = createMemo(() => voiceClock(Math.round(length()), locale.n));
        const clock = createMemo(() =>
        {
            const scrubNow = scrub();
            const placeNow = place();
            return scrubNow === null
                ? active() || placeNow > 0 ? voiceClock(placeNow, locale.n) : total()
                : voiceClock(scrubNow * length(), locale.n);
        });
        const sending = createMemo(() => chat.uploadOf(props.message.id));
        const uploading = createMemo(() => sending() !== null);
        const fresh = createMemo(() => mine() ? props.message.outgoing !== 'failed' && props.message.heard !== true : props.message.played !== true);
        const unheard = createMemo(() => locale.t(mine() ? 'chat.voice.unheard' : 'chat.voice.unplayed'));
        const speed = createMemo(() => `${ locale.n(active() ? player.rate() : 1) }×`);
        const label = createMemo(() => playing() ? locale.t('chat.voice.pause') : (loading() ? locale.t('chat.voice.cancel') : locale.t('chat.voice.play', { time: total() })));
        const said = createMemo(() =>
        {
            const faultNow = fault();
            return faultNow === null ? '' : locale.t(FAULTS[faultNow]);
        });
        const reserve = createMemo(() => props.reserve);
        const room = createMemo(() => props.trail ? 'invisible ps-2 pe-4' : 'invisible ps-2');

        return h('div',
            {
                class: 'flex items-center gap-2.5 py-0.5',
                dir: 'ltr',
                role: 'group',
                'aria-label': () => locale.t('chat.voice.label', { time: total() }),
                'data-voice': () => props.message.id
            },
            h('button',
                {
                    type: 'button',
                    class: () => [
                        'relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full transition-transform duration-150 active:scale-95 disabled:cursor-default disabled:opacity-60 motion-reduce:transition-none coarse:h-11 coarse:w-11',
                        mine()
                            ? 'bg-accent-ink text-accent-fill focus-visible:outline-accent-ink'
                            : 'bg-accent-fill text-accent-ink'
                    ].join(' '),
                    'aria-label': () => label(),
                    'aria-busy': () => loading() ? 'true' : undefined,
                    disabled: () => broken(),
                    'data-play': () => playing() ? 'playing' : loading() ? 'loading' : 'paused',
                    onClick: () => player.toggle(props.message)
                },
                Show({
                    get when() { return loading(); },
                    fallback: () => Icon({
                        get name() { return broken() ? 'alert' : playing() ? 'pause' : 'play'; },
                        get size() { return 18; },
                        get class() { return broken() ? '' : 'fill-current'; }
                    }),
                    children: () => Spinner({ get size() { return 20; } })
                }),
                Show({
                    get when() { return uploading(); },
                    children: () => h('svg',
                        {
                            class: 'pointer-events-none absolute -inset-1 -rotate-90',
                            viewBox: '0 0 48 48',
                            'aria-hidden': 'true',
                            'data-upload': true
                        },
                        h('circle',
                            {
                                cx: '24',
                                cy: '24',
                                r: '22.5',
                                fill: 'none',
                                stroke: 'currentColor',
                                'stroke-opacity': '0.25',
                                'stroke-width': '2.5'
                            }
                        ),
                        h('circle',
                            {
                                cx: '24',
                                cy: '24',
                                r: '22.5',
                                fill: 'none',
                                stroke: 'currentColor',
                                'stroke-width': '2.5',
                                'stroke-linecap': 'round',
                                pathLength: '100',
                                'stroke-dasharray': '100',
                                'stroke-dashoffset': () => 100 - Math.round((sending() ?? 0) * 100)
                            }
                        )
                    )
                })
            ),
            h('div', { class: 'flex w-48 min-w-0 max-w-full flex-col gap-1' },
                VoiceWave({
                    get levels() { return levels(); },
                    get played() { return played(); },
                    get length() { return length(); },
                    get place() { return place(); },
                    get mine() { return mine(); },
                    get disabled() { return broken(); },
                    get label() { return locale.t('chat.voice.seek'); },
                    get valueText() { return locale.t('chat.voice.at', { at: clock(), total: total() }); },
                    onSeek: (seconds, pressed) => player.seek(props.message, seconds, pressed),
                    onScrub: (fraction) => setScrub.set(fraction)
                }),
                Show({
                    get when() { return faulted(); },
                    fallback: () => h('span',
                        {
                            class: () => [
                                'flex min-h-3 items-center gap-1.5 text-ui-2xs leading-none',
                                mine() ? 'text-accent-ink/75' : 'text-muted'
                            ].join(' ')
                        },
                        h('span', { class: 'tabular-nums', 'data-clock': true }, () => clock()),
                        Show({
                            get when() { return fresh(); },
                            children: () => h('span',
                                {
                                    'data-fresh': true,
                                    class: () => [
                                        'h-1.5 w-1.5 shrink-0 rounded-full',
                                        mine() ? 'bg-accent-ink' : 'bg-accent'
                                    ].join(' ')
                                },
                                h('span', { class: 'sr-only' }, () => unheard())
                            )
                        }),
                        Show({
                            get when() { return active(); },
                            children: () => h('button',
                                {
                                    type: 'button',
                                    'data-speed': true,
                                    class: () => [
                                        'relative cursor-pointer rounded-full px-1.5 py-0.5 font-semibold tabular-nums coarse:before:absolute coarse:before:-inset-x-1.5 coarse:before:-inset-y-3.5',
                                        mine()
                                            ? 'bg-accent-ink/20 text-accent-ink focus-visible:outline-accent-ink'
                                            : 'bg-accent/15 text-accent'
                                    ].join(' '),
                                    'aria-label': () => locale.t('chat.voice.speed', { rate: speed() }),
                                    onClick: () => player.nextRate()
                                },
                                () => speed()
                            )
                        }),
                        h('span', { 'aria-hidden': 'true', class: () => `ms-auto ${ room() }` }, () => reserve())
                    ),
                    children: () => h('span',
                        {
                            class: () => [
                                'flex items-start gap-1 text-ui-2xs leading-snug',
                                alarming() ? 'text-danger' : mine() ? 'text-accent-ink/85' : 'text-muted'
                            ].join(' '),
                            role: () => alarming() ? 'alert' : 'status',
                            'data-fault': () => fault() ?? ''
                        },
                        h('span', { class: 'min-w-0 flex-1', dir: () => locale.dir() },
                            () => said(),
                            Show({
                                get when() { return retry(); },
                                children: () => h('button',
                                    {
                                        type: 'button',
                                        class: 'relative ms-1 cursor-pointer font-semibold underline-offset-2 hover:underline coarse:before:absolute coarse:before:-inset-x-1 coarse:before:-inset-y-3.5',
                                        onClick: () => player.toggle(props.message)
                                    },
                                    () => locale.t('common.retry')
                                )
                            })
                        ),
                        h('span', { 'aria-hidden': 'true', class: () => `shrink-0 ${ room() }` }, () => reserve())
                    )
                })
            )
        );
    });
}
