import { createSignal, createMemo, onMount, Show, h, componentScope } from 'azerothjs';

import type { CallView } from '../../../shared/api/api.ts';
import { openCallView } from '../lib/call-view.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { useCalls } from '../stores/calls.store.ts';
import { useDevice } from '../../../shared/stores/device.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useRealtime } from '../../../shared/api/realtime.store.ts';
import { useVoice } from '../stores/voice.store.ts';
import { voiceClock } from '../../chat/components/gist.ts';
import { groupOfCall, heardIn, lastedOf, liveSaid, ticking, voiceChatSaid } from './said.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';

/**
 * The call this page is part of (MS-D38): one ringing for the reader, with Accept and Decline and
 * the whole screen on a phone; one the reader is ringing, Calling and then Ringing once a page of
 * theirs has it; one that is live, with its time, the microphone and the way out, wherever no bar
 * across the top of the page shows it (a table); and, for a moment, how one ended. A group's voice
 * chat is named by its group and is left rather than hung up.
 */
export default function CallCard()
{
    return componentScope(() =>
    {
        const calls = useCalls();
        const people = usePeople();
        const locale = useLocale();
        const voice = useVoice();
        const device = useDevice();
        const realtime = useRealtime();
        const [now, setNow] = createSignal(runtime().clock.now());
        const call = createMemo(() => calls.current());
        const barred = createMemo(() =>
        {
            const callNow = call();
            return calls.barred() && callNow !== null && callNow.state === 'live';
        });
        const shown = createMemo(() => call() !== null && !barred());
        const grouped = createMemo(() =>
        {
            const callNow = call();
            return callNow !== null && callNow.kind === 'group';
        });
        const person = createMemo(() => call()?.person ?? '');
        const name = createMemo(() =>
        {
            const personNow = person();
            return grouped()
                ? groupOfCall(call()) ?? locale.t('call.voiceChat.action')
                : people.byHandle(personNow)?.displayName ?? personNow;
        });
        const incoming = createMemo(() =>
        {
            const callNow = call();
            return callNow !== null && callNow.state === 'ringing' && !callNow.out;
        });
        const outgoing = createMemo(() =>
        {
            const callNow = call();
            return callNow !== null && callNow.state === 'ringing' && callNow.out;
        });
        const live = createMemo(() =>
        {
            const callNow = call();
            return callNow !== null && callNow.state === 'live';
        });
        const ended = createMemo(() =>
        {
            const callNow = call();
            return callNow !== null && callNow.state === 'ended';
        });
        const here = createMemo(() => calls.here());
        const heard = createMemo(() => heardIn(call(), here(), voice));
        const joining = createMemo(() => here() && voice.joining());
        const full = createMemo(() => incoming() && device.posture() === 'phone');
        const lasted = createMemo(() => lastedOf(call(), now(), realtime.toLocal));
        const endingOf = (one: CallView) =>
        {
            switch (one.ending)
            {
                case 'answered':
                    return locale.t('call.ended.answered', { duration: voiceClock(lasted(), locale.n) });
                case 'missed':
                    return locale.t(one.out ? 'call.ended.noAnswer' : 'call.ended.missed');
                case 'declined':
                    return one.out ? locale.t('call.ended.declinedBy', { name: name() }) : locale.t('call.ended.declined');
                case 'busy':
                    return one.out ? locale.t('call.ended.busy', { name: name() }) : locale.t('call.ended.missed');
                case 'cancelled':
                    return locale.t(one.out ? 'call.ended.cancelled' : 'call.ended.missed');
                default:
                    return locale.t('call.ended.failed');
            }
        };
        const calling = createMemo(() => locale.t('call.incoming', { name: name() }));
        const status = createMemo(() => (() =>
        {
            if (call() === null)
            {
                return '';
            }

            if (incoming())
            {
                return locale.t('call.onTheWay');
            }

            if (outgoing())
            {
                return locale.t(call()!.rung ? 'call.ringing' : 'call.calling');
            }

            if (live())
            {
                return grouped() ? voiceChatSaid(here(), joining(), lasted(), locale) : liveSaid(here(), heard(), lasted(), locale);
            }

            return grouped() ? locale.t('call.voiceChat.ended', { duration: voiceClock(lasted(), locale.n) }) : endingOf(call()!);
        })());
        const opens = createMemo(() => locale.t(grouped() ? 'call.voiceChat.openBar' : 'call.bar.open', { name: name() }));
        const leaves = createMemo(() => locale.t(grouped() ? 'call.voiceChat.leave' : 'call.hangUp'));
        const id = createMemo(() => call()?.id ?? '');
        onMount(() => {
            return ticking((at) => setNow.set(at));
        });

        return Show({
            get when() { return shown(); },
            children: () => h('div',
                {
                    role: 'region',
                    class: () => [
                        'fixed z-(--z-toast) flex justify-center',
                        full()
                            ? 'inset-0 items-center bg-void/95 backdrop-blur-xl'
                            : 'inset-x-0 inset-bs-[calc(env(safe-area-inset-top,0px)+0.5rem)] px-3 pointer-events-none'
                    ].join(' '),
                    'data-call': () => id(),
                    'data-call-state': () => call()?.state ?? '',
                    'data-full': () => full() ? '' : undefined,
                    'aria-label': () => locale.t('call.region'),
                    'aria-live': () => incoming() ? 'assertive' : 'polite'
                },
                h('div',
                    {
                        'data-call-card': true,
                        class: () => [
                            'pointer-events-auto relative flex inline-full max-inline-[26rem] rounded-panel border border-line bg-lifted p-3 [box-shadow:var(--shadow-3)] animate-toast-in',
                            full()
                                ? 'flex-col items-center gap-6 border-0 bg-transparent p-6 [box-shadow:none]'
                                : 'flex-wrap items-center gap-3'
                        ].join(' ')
                    },
                    h('span', { class: 'flex shrink-0', 'aria-hidden': 'true' },
                        Show({
                            get when() { return grouped(); },
                            fallback: () => Avatar({
                                get person() { return people.byHandle(person()); },
                                get size() { return full() ? '2xl' : 'md'; }
                            }),
                            children: () => h('span',
                                {
                                    class: 'grid size-10 place-items-center rounded-full bg-live/15 text-live',
                                    'data-call-crest': true
                                },
                                Icon({ name: 'call', get size() { return 20; } })
                            )
                        })
                    ),
                    h('span',
                        {
                            class: () => [
                                'flex min-w-0 flex-col',
                                full() ? 'items-center text-center' : 'flex-1 basis-40'
                            ].join(' ')
                        },
                        h('span',
                            {
                                'data-call-heading': true,
                                class: () => [
                                    'break-words font-semibold text-text',
                                    full() ? 'text-ui-xl' : 'text-ui-base'
                                ].join(' '),
                                dir: () => locale.dir()
                            },
                            Show({
                                get when() { return incoming(); },
                                fallback: () => h('bdi', {}, () => name()),
                                children: () => [calling()]
                            })
                        ),
                        h('span', { class: 'text-balance text-ui-sm text-muted', 'data-call-status': true },
                            () => status()
                        )
                    ),
                    h('span',
                        {
                            class: () => ['flex shrink-0 items-center', full() ? 'gap-10' : 'ms-auto gap-2'].join(' ')
                        },
                        Show({
                            get when() { return incoming(); },
                            children: () => [
                                h('span', { class: 'contents', 'data-call-decline': true },
                                    Button({
                                        variant: 'destructive',
                                        get size() { return full() ? 'lg' : 'sm'; },
                                        leading: 'hang-up',
                                        onClick: () => void calls.decline(id()),
                                        children: () => locale.t('call.decline')
                                    })
                                ),
                                h('span', { class: 'contents', 'data-call-accept': true },
                                    Button({
                                        variant: 'live',
                                        get size() { return full() ? 'lg' : 'sm'; },
                                        leading: 'call',
                                        onClick: () => void calls.accept(id()),
                                        children: () => locale.t('call.accept')
                                    })
                                )
                            ]
                        }),
                        Show({
                            get when() { return outgoing(); },
                            children: () => h('span', { class: 'contents', 'data-call-cancel': true },
                                Button({
                                    variant: 'destructive',
                                    size: 'sm',
                                    leading: 'hang-up',
                                    onClick: () => void calls.hangUp(id()),
                                    children: () => locale.t('call.cancel')
                                })
                            )
                        }),
                        Show({
                            get when() { return live(); },
                            children: () => [
                                IconButton({
                                    icon: 'expand',
                                    get label() { return opens(); },
                                    variant: 'ghost',
                                    onClick: () => openCallView()
                                }),
                                Show({
                                    get when() { return here(); },
                                    children: () => IconButton({
                                        get icon() { return voice.muted() ? 'voice-off' : 'voice'; },
                                        get label() { return locale.t(voice.muted() ? 'call.unmute' : 'call.mute'); },
                                        variant: 'ghost',
                                        get pressed() { return voice.muted(); },
                                        onClick: () => voice.toggleMute()
                                    })
                                }),
                                h('span', { class: 'contents', 'data-call-hang-up': true },
                                    Button({
                                        variant: 'destructive',
                                        size: 'sm',
                                        leading: 'hang-up',
                                        onClick: () => void calls.hangUp(id()),
                                        children: () => leaves()
                                    })
                                )
                            ]
                        }),
                        Show({
                            get when() { return ended(); },
                            children: () => IconButton({
                                icon: 'close',
                                get label() { return locale.t('call.close'); },
                                variant: 'ghost',
                                onClick: () => calls.dismiss(id())
                            })
                        })
                    )
                )
            )
        });
    });
}
