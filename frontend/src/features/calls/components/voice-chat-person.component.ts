import { createMemo, h, Show, componentScope } from 'azerothjs';

import ConfirmSheet from '../../../shared/ui/confirm-sheet.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import VoicePeer from './voice-peer.component.ts';
import { groupOutranks as outranks } from '../../../../../backend/src/contract.ts';
import { useAccount } from '../../account/stores/account.store.ts';
import { useCalls } from '../stores/calls.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';

/**
 * Somebody in a group's voice chat, as its view lists them (MS-D33): their line, where the group
 * places them, whether they are held or have a hand up, and, for a reader who may run the voice chat
 * and stands above them, the way to let them speak or hold them and to take them out of it, which
 * is asked first because they cannot come back into this one.
 */
export default function VoiceChatPerson(props: { who: string })
{
    return componentScope(() =>
    {
        const calls = useCalls();
        const account = useAccount();
        const locale = useLocale();
        const people = usePeople();
        const overlay = useOverlay();
        const call = createMemo(() => calls.current());
        const person = createMemo(() => call()?.people?.find((one) => one.who === props.who) ?? null);
        const mine = createMemo(() => call()?.people?.find((one) => one.who === account.user()?.id) ?? null);
        const held = createMemo(() =>
        {
            const personNow = person();
            return personNow !== null && personNow.held;
        });
        const hand = createMemo(() =>
        {
            const personNow = person();
            return personNow !== null && personNow.hand;
        });
        const role = createMemo(() => person()?.role ?? 'member');
        const placed = createMemo(() => role() !== 'member');
        const marked = createMemo(() => placed() || held() || hand());
        const runs = createMemo(() =>
        {
            const mineNow = mine();
            return call()?.may?.calls === true && mineNow !== null && outranks(mineNow.role ?? null, role());
        });
        const known = createMemo(() => people.byHandle(props.who));
        const name = createMemo(() =>
        {
            const knownNow = known();
            return knownNow === null ? props.who : locale.text(knownNow.displayName);
        });
        const id = createMemo(() => call()?.id ?? '');
        const remove = async () =>
        {
            const title = locale.t('call.voiceChat.removeAsk', { name: name() });
            const lead = locale.t('call.voiceChat.removeLead');

            if ((await overlay.open(ConfirmSheet, { title, lead, confirm: locale.t('call.voiceChat.removeConfirm'), destructive: true }, { label: title }).closed) === true)
            {
                void calls.remove(id(), props.who);
            }
        };

        return h('div', { class: 'flex flex-col', 'data-voice-chat-person': () => props.who },
            VoicePeer({ get who() { return props.who; } }),
            Show({
                get when() { return marked(); },
                children: () => h('span', { class: 'block ps-16 pe-3 pb-2' },
                    h('span', { class: 'facts text-ui-2xs text-muted', 'data-voice-chat-marks': true },
                        Show({
                            get when() { return placed(); },
                            children: () => h('span', { 'data-role': () => role() },
                                () => locale.t(`groups.role.${ role() }`)
                            )
                        }),
                        Show({
                            get when() { return held(); },
                            children: () => h('span', { class: 'font-semibold text-gold', 'data-held': true },
                                () => locale.t('call.voiceChat.held')
                            )
                        }),
                        Show({
                            get when() { return hand(); },
                            children: () => h('span', { class: 'font-semibold text-accent', 'data-hand': true },
                                () => locale.t('call.voiceChat.hand')
                            )
                        })
                    )
                )
            }),
            Show({
                get when() { return runs(); },
                children: () => h('span', { class: 'flex flex-wrap gap-2 ps-16 pe-3 pb-3', 'data-voice-chat-staff': true },
                    h('span', { class: 'contents', 'data-voice-chat-hold': true },
                        Button({
                            size: 'sm',
                            variant: 'secondary',
                            get leading() { return held() ? 'voice' : 'voice-off'; },
                            get label()
                            {
                                return locale.t(
                                    held() ? 'call.voiceChat.letSpeakOf' : 'call.voiceChat.holdOf',
                                    { name: name() }
                                );
                            },
                            onClick: () => void calls.hold(id(), props.who, !held()),
                            children: () => locale.t(held() ? 'call.voiceChat.letSpeak' : 'call.voiceChat.hold')
                        })
                    ),
                    h('span', { class: 'contents', 'data-voice-chat-remove': true },
                        Button({
                            size: 'sm',
                            variant: 'destructive-ghost',
                            leading: 'close',
                            get label() { return locale.t('call.voiceChat.removeOf', { name: name() }); },
                            onClick: () => void remove(),
                            children: () => locale.t('call.voiceChat.remove')
                        })
                    )
                )
            })
        );
    });
}
