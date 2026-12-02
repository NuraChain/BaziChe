import { untrack, createSignal, createMemo, createEffect, onMount, h, Show, For, componentScope } from 'azerothjs';

import ConfirmSheet from '../../../shared/ui/confirm-sheet.component.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import Panel from '../../../shared/ui/panel.component.ts';
import SheetHeader from '../../../shared/ui/sheet-header.component.ts';
import VoiceInputSettings from './voice-input-settings.component.ts';
import VoiceOutputSettings from './voice-output-settings.component.ts';
import VoicePeer from './voice-peer.component.ts';
import VoiceChatPerson from './voice-chat-person.component.ts';
import { haptic } from '../../../shared/lib/haptics.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { useAccount } from '../../account/stores/account.store.ts';
import { useCalls } from '../stores/calls.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay, type OverlayProps } from '../../../shared/stores/overlay.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useRealtime } from '../../../shared/api/realtime.store.ts';
import { useVoice } from '../stores/voice.store.ts';
import { groupOfCall, heardIn, lastedOf, liveSaid, ticking, voiceChatSaid } from './said.ts';

/**
 * The live call, opened from its bar or its card (MS-D38): who it is with, ringed while they speak and
 * marked while they have muted themselves, how their line is doing, the reader's own microphone and
 * the way out, then the microphone's and the speaker's own settings. It goes when the call does.
 *
 * A group's voice chat lists everybody in it but the reader (MS-D33). The reader raises or lowers a
 * hand, and is told when they are held and so only listen; whoever may run it holds everybody below
 * them at once and ends it for everyone, which is asked first.
 */
export default function CallView(props: OverlayProps)
{
    return componentScope(() =>
    {
        const calls = useCalls();
        const account = useAccount();
        const locale = useLocale();
        const overlay = useOverlay();
        const people = usePeople();
        const voice = useVoice();
        const realtime = useRealtime();
        const [now, setNow] = createSignal(runtime().clock.now());
        const call = createMemo(() => calls.current());
        const live = createMemo(() =>
        {
            const callNow = call();
            return callNow !== null && callNow.state === 'live';
        });
        const grouped = createMemo(() =>
        {
            const callNow = call();
            return callNow !== null && callNow.kind === 'group';
        });
        const here = createMemo(() => calls.here());
        const person = createMemo(() => call()?.person ?? '');
        const name = createMemo(() =>
        {
            const personNow = person();
            return grouped()
                ? groupOfCall(call()) ?? locale.t('call.voiceChat.action')
                : people.byHandle(personNow)?.displayName ?? personNow;
        });
        const heard = createMemo(() => heardIn(call(), here(), voice));
        const joining = createMemo(() => here() && voice.joining());
        const lasted = createMemo(() => lastedOf(call(), now(), realtime.toLocal));
        const status = createMemo(() =>
        {
            const hereNow = here();
            const lastedNow = lasted();
            return grouped()
                ? voiceChatSaid(hereNow, joining(), lastedNow, locale)
                : liveSaid(hereNow, heard(), lastedNow, locale);
        });
        const them = createMemo(() => voice.people().find((one) => one.who === person()) ?? null);
        const speaking = createMemo(() =>
        {
            const themNow = them();
            return themNow !== null && themNow.speaking;
        });
        const quiet = createMemo(() =>
        {
            const themNow = them();
            return themNow !== null && themNow.muted;
        });
        const muted = createMemo(() => voice.muted());
        const mic = createMemo(() => voice.mic() === 'live');
        const mine = createMemo(() => call()?.people?.find((one) => one.who === account.user()?.id) ?? null);
        const listening = createMemo(() =>
        {
            const mineNow = mine();
            return mineNow !== null && mineNow.held;
        });
        const speaks = createMemo(() => here() && !listening());
        const handUp = createMemo(() =>
        {
            const mineNow = mine();
            return mineNow !== null && mineNow.hand;
        });
        const runs = createMemo(() => call()?.may?.calls === true);
        const others = createMemo(() => (call()?.people ?? []).filter((one) => one.who !== account.user()?.id).map((one) => one.who));
        const company = createMemo(() => others().length > 0);
        const count = createMemo(() => call()?.people?.length ?? 0);
        const title = createMemo(() => locale.t(grouped() ? 'call.voiceChat.title' : 'call.view.title', { name: name() }));
        const leaves = createMemo(() => locale.t(grouped() ? 'call.voiceChat.leave' : 'call.hangUp'));
        const away = createMemo(() => locale.t(grouped() ? 'call.voiceChat.elsewhere' : 'call.elsewhere'));
        const id = createMemo(() => call()?.id ?? '');
        const end = async () =>
        {
            const asked = locale.t('call.voiceChat.endAsk');

            if ((await overlay.open(ConfirmSheet, { title: asked, lead: locale.t('call.voiceChat.endLead'), confirm: locale.t('call.voiceChat.endConfirm'), destructive: true }, { label: asked }).closed) === true)
            {
                void calls.end(id());
            }
        };
        createEffect(() => {
            if (!live())
            {
                untrack(() => props.close());
            }
        });
        onMount(() => {
            const stopTicking = ticking((at) => setNow.set(at));
            const stopLines = voice.watchLines();

            return () =>
            {
                stopLines();
                stopTicking();
            };
        });

        return h('div', { class: 'flex flex-col gap-5 p-5', 'data-call-view': () => id() },
            SheetHeader({ get title() { return title(); }, onClose: () => props.close() }),
            Show({
                get when() { return grouped(); },
                fallback: () => h('div', { class: 'flex flex-col items-center gap-2 text-center' },
                    h('span',
                        {
                            'aria-hidden': 'true',
                            class: () => [
                                'flex rounded-full transition-shadow duration-150',
                                speaking() ? 'ring-2 ring-live ring-offset-4 ring-offset-lifted' : ''
                            ].join(' '),
                            'data-speaking': () => speaking() ? '' : undefined
                        },
                        Avatar({ get person() { return people.byHandle(person()); }, size: '2xl' })
                    ),
                    h('span', { class: 'text-ui-xl font-semibold text-text', dir: () => locale.dir() },
                        h('bdi', {}, () => name())
                    ),
                    h('span', { class: 'text-ui-sm text-muted', 'data-call-view-status': true }, () => status()),
                    Show({
                        get when() { return quiet(); },
                        children: () => h('span', { class: 'text-ui-xs text-gold', 'data-call-view-muted': true },
                            () => locale.t('call.view.muted', { name: name() })
                        )
                    })
                ),
                children: () => h('div', { class: 'flex flex-col items-center gap-1 text-center' },
                    h('span', { class: 'text-ui-sm text-muted', 'data-call-view-status': true }, () => status()),
                    Show({
                        get when() { return listening(); },
                        children: () => h('p', { class: 'text-balance text-ui-sm text-gold', 'data-call-view-held': true },
                            () => locale.t('call.voiceChat.heldSelf')
                        )
                    })
                )
            }),
            h('div',
                {
                    class: 'flex flex-wrap justify-center gap-2',
                    role: 'group',
                    'aria-label': () => locale.t(grouped() ? 'call.voiceChat.region' : 'call.region')
                },
                Show({
                    get when() { return speaks(); },
                    children: () => h('span', { class: 'contents', 'data-call-view-mute': true },
                        Button({
                            get variant() { return muted() ? 'outline' : 'secondary'; },
                            get leading() { return muted() ? 'voice-off' : 'voice'; },
                            size: 'sm',
                            get disabled() { return !mic() || joining(); },
                            get pressed() { return mic() && !muted(); },
                            onClick: () =>
                            {
                                haptic('tick');
                                voice.toggleMute();
                            },
                            children: () => locale.t(
                                !mic() ? 'voice.micUnavailable' : muted() ? 'voice.unmute' : 'voice.mute'
                            )
                        })
                    )
                }),
                Show({
                    get when() { return grouped(); },
                    children: () => h('span', { class: 'contents', 'data-call-view-hand': true },
                        Button({
                            get variant() { return handUp() ? 'secondary' : 'outline'; },
                            leading: 'hand',
                            size: 'sm',
                            get pressed() { return handUp(); },
                            onClick: () =>
                            {
                                haptic('tick');
                                void calls.hand(id(), !handUp());
                            },
                            children: () => locale.t(handUp() ? 'call.voiceChat.lowerHand' : 'call.voiceChat.raiseHand')
                        })
                    )
                }),
                h('span', { class: 'contents', 'data-call-view-hang-up': true },
                    Button({
                        variant: 'destructive',
                        size: 'sm',
                        leading: 'hang-up',
                        onClick: () => void calls.hangUp(id()),
                        children: () => leaves()
                    })
                )
            ),
            Show({
                get when() { return runs(); },
                children: () => h('div', { class: 'flex flex-wrap justify-center gap-2', 'data-call-view-staff': true },
                    h('span', { class: 'contents', 'data-call-view-hold-all': true },
                        Button({
                            variant: 'outline',
                            leading: 'voice-off',
                            size: 'sm',
                            onClick: () => void calls.holdAll(id()),
                            children: () => locale.t('call.voiceChat.holdAll')
                        })
                    ),
                    h('span', { class: 'contents', 'data-call-view-end': true },
                        Button({
                            variant: 'destructive-ghost',
                            leading: 'hang-up',
                            size: 'sm',
                            onClick: () => void end(),
                            children: () => locale.t('call.voiceChat.end')
                        })
                    )
                )
            }),
            Show({
                get when() { return here(); },
                fallback: () => h('p', { class: 'text-center text-ui-sm text-muted', 'data-call-view-away': true },
                    () => away()
                ),
                children: () => [
                    Show({
                        get when() { return grouped(); },
                        fallback: () => h('section', { class: 'flex flex-col gap-3', 'aria-labelledby': 'call-view-people' },
                            h('h3', { id: 'call-view-people', class: 'label text-ui-sm text-text' },
                                () => locale.t('voice.manager.people')
                            ),
                            h('ul', { class: 'divide-y divide-line rounded-panel border border-line bg-field' },
                                h('li', { class: 'voice-peer', 'data-who': () => person() },
                                    VoicePeer({ get who() { return person(); } })
                                )
                            )
                        ),
                        children: () => h('section', { class: 'flex flex-col gap-3', 'aria-labelledby': 'call-view-people' },
                            h('h3',
                                {
                                    id: 'call-view-people',
                                    class: 'label text-ui-sm text-text',
                                    'data-call-view-count': true
                                },
                                () => locale.t('call.voiceChat.here', { count: count() })
                            ),
                            Show({
                                get when() { return company(); },
                                fallback: () => h('p', { class: 'text-ui-sm text-muted' },
                                    () => locale.t('voice.manager.alone')
                                ),
                                children: () => h('ul', { class: 'divide-y divide-line rounded-panel border border-line bg-field' },
                                    For({
                                        get each() { return others(); },
                                        key: (who) => who,
                                        children: (who) => h('li', { class: 'voice-peer', 'data-who': () => who() },
                                            VoiceChatPerson({ get who() { return who(); } })
                                        )
                                    })
                                )
                            })
                        )
                    }),
                    Panel({ stack: 'md', children: () => VoiceInputSettings() }),
                    Panel({ stack: 'md', children: () => VoiceOutputSettings() })
                ]
            })
        );
    });
}
