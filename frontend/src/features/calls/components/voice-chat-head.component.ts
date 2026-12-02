import { onCleanup, untrack, createSignal, createMemo, createEffect, onMount, Show, h, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import AvatarGroup from '../../../shared/ui/avatar-group.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import type { Person } from '../../../shared/data/person.ts';
import { openCallView } from '../lib/call-view.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { useAccount } from '../../account/stores/account.store.ts';
import { useCalls } from '../stores/calls.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useRealtime } from '../../../shared/api/realtime.store.ts';
import { useVoice } from '../stores/voice.store.ts';
import { groupOfCall, lastedOf, ticking, voiceChatSaid } from './said.ts';

/**
 * The voice chat running in a group's room, under the head of its thread (MS-D38): the first faces in
 * its room, how many are there, and Join where the group lets the reader in; nothing while none runs.
 * For a reader in it on this tab it is the voice chat's bar in its own thread, which draws no strips:
 * how long it has run, pressed for the call's view, the microphone and Leave. Whenever the reader's
 * call is this voice chat, on this tab or another device, the card leaves it to the strip, as it does
 * to the bar across the top of other pages, rather than lying over the thread's head and its Join.
 * Somebody the staff took out of it is told so under the count and offered no Join, since the server
 * keeps them out of it for as long as it runs. `joins` is whether the group lets the reader in, asked
 * of the group.
 */
export default function VoiceChatHead(props: { room: string; joins: boolean })
{
    return componentScope(() =>
    {
        const calls = useCalls();
        const account = useAccount();
        const locale = useLocale();
        const people = usePeople();
        const voice = useVoice();
        const realtime = useRealtime();
        const [now, setNow] = createSignal(runtime().clock.now());
        const call = createMemo(() => calls.roomCall());
        const live = createMemo(() => call() !== null);
        const id = createMemo(() => call()?.id ?? '');
        const count = createMemo(() => call()?.here ?? 0);
        const faces = createMemo(() => (call()?.faces ?? []).flatMap((handle): Person[] =>
        {
            const found = people.byHandle(handle);

            return found === null ? [] : [found];
        }));
        const current = createMemo(() => calls.current());
        const ours = createMemo(() => live() && current()?.id === id());
        const inIt = createMemo(() => ours() && calls.here());
        const removed = createMemo(() => call()?.removed === true);
        const offered = createMemo(() => live() && !inIt() && props.joins && !removed());
        const held = createMemo(() => current()?.people?.find((one) => one.who === account.user()?.id)?.held === true);
        const speaks = createMemo(() => inIt() && !held());
        const muted = createMemo(() => voice.muted());
        const status = createMemo(() => voiceChatSaid(true, voice.joining(), lastedOf(current(), now(), realtime.toLocal), locale));
        const opens = createMemo(() => locale.t('call.voiceChat.openBar', { name: groupOfCall(current()) ?? locale.t('call.voiceChat.action') }));
        createEffect(() => {
            if (!ours())
            {
                return;
            }

            const release = untrack(() => calls.bar());

            onCleanup(release);
        });
        onMount(() => {
            const unwatch = calls.watchRoom(props.room);
            const stop = ticking((at) => setNow.set(at));

            return () =>
            {
                stop();
                unwatch();
            };
        });

        return Show({
            get when() { return live(); },
            children: () => h('div',
                {
                    class: 'pointer-events-auto flex min-h-11 items-center gap-2 rounded-[1.375rem] border border-live/40 bg-void/35 py-1 ps-3 pe-1 shadow-[var(--shadow-2)] backdrop-blur-xl backdrop-saturate-150',
                    role: 'region',
                    'aria-label': () => locale.t('call.voiceChat.region'),
                    'data-voice-chat': () => id()
                },
                Show({
                    get when() { return inIt(); },
                    fallback: () => h('span', { class: 'flex min-w-0 flex-1 items-center gap-2' },
                        Icon({ name: 'call', get size() { return 16; }, class: 'shrink-0 text-live' }),
                        AvatarGroup({
                            get people() { return faces(); },
                            get total() { return count(); },
                            size: 'xs',
                            get max() { return 3; },
                            class: 'shrink-0'
                        }),
                        h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                            h('span', { class: 'truncate text-ui-sm text-text', 'data-voice-chat-here': true },
                                () => locale.t('call.voiceChat.here', { count: count() })
                            ),
                            Show({
                                get when() { return removed(); },
                                children: () => h('span',
                                    {
                                        class: 'line-clamp-2 text-balance text-ui-2xs text-muted',
                                        'data-voice-chat-removed': true
                                    },
                                    () => locale.t('call.refused.call-removed')
                                )
                            })
                        )
                    ),
                    children: () => h('span', { class: 'contents', 'data-voice-chat-open': true },
                        h('button',
                            {
                                type: 'button',
                                class: 'flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-control text-start',
                                'aria-haspopup': 'dialog',
                                'aria-label': () => opens(),
                                onClick: () => openCallView()
                            },
                            Icon({ name: 'call', get size() { return 16; }, class: 'shrink-0 text-live' }),
                            AvatarGroup({
                                get people() { return faces(); },
                                get total() { return count(); },
                                size: 'xs',
                                get max() { return 3; },
                                class: 'shrink-0'
                            }),
                            h('span',
                                { class: 'min-w-0 flex-1 truncate text-ui-sm text-text', 'data-voice-chat-here': true },
                                () => locale.t('call.voiceChat.here', { count: count() })
                            ),
                            h('span', { class: 'shrink-0 text-ui-sm text-live', 'data-voice-chat-status': true },
                                () => status()
                            )
                        )
                    )
                }),
                Show({
                    get when() { return offered(); },
                    children: () => h('span', { class: 'contents', 'data-voice-chat-join': true },
                        Button({
                            variant: 'live',
                            size: 'sm',
                            onClick: () => void calls.join(id(), props.room),
                            children: () => locale.t('call.voiceChat.join')
                        })
                    )
                }),
                Show({
                    get when() { return speaks(); },
                    children: () => h('span', { class: 'contents', 'data-voice-chat-mute': true },
                        IconButton({
                            get icon() { return muted() ? 'voice-off' : 'voice'; },
                            get label() { return locale.t(muted() ? 'call.unmute' : 'call.mute'); },
                            variant: 'ghost',
                            get pressed() { return muted(); },
                            onClick: () => voice.toggleMute()
                        })
                    )
                }),
                Show({
                    get when() { return inIt(); },
                    children: () => h('span', { class: 'contents', 'data-voice-chat-leave': true },
                        Button({
                            variant: 'destructive',
                            size: 'sm',
                            leading: 'hang-up',
                            onClick: () => void calls.hangUp(id()),
                            children: () => locale.t('call.voiceChat.leave')
                        })
                    )
                })
            )
        });
    });
}
