import AiBadge from '../../games/components/ai-badge.component.ts';
import { untrack, useNavigate, createSignal, createMemo, onMount, h, Show, For, componentScope } from 'azerothjs';

import type { MatchPlayer } from '../../../engine/core/match.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import type { IconName } from '../../../shared/icons/registry.ts';
import ConfirmSheet from '../../../shared/ui/confirm-sheet.component.ts';
import { usePeople } from '../stores/people.store.ts';
import { useChat } from '../../chat/stores/chat.store.ts';
import { useDonations } from '../../donate/stores/donations.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useSocial } from '../stores/social.store.ts';
import { LOUDEST, useVoice } from '../../calls/stores/voice.store.ts';
import { useWatch } from '../../games/stores/watch.store.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import Slider from '../../../shared/ui/slider.component.ts';
import LazyWornLooks from './lazy-worn-looks.component.ts';
import ReportSheet from './report-sheet.component.ts';
import { copyText } from '../../../shared/lib/clipboard.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { whyMessage } from '../../chat/lib/message-refusal.ts';
import { playWith } from '../../games/lib/play-with.ts';
import { placeCall } from '../../calls/lib/place-call.ts';
import { giveTo } from '../../donate/lib/donate-sheet.ts';

interface Action
{
    id: string;
    icon: IconName;
    label: string;
    danger?: boolean;
    /** Why the row is drawn and does nothing: what it would do is turned off here. */
    off?: string;
    run: () => void;
}

/**
 * What you can do about a person, and — when this was opened from a message — about that message.
 *
 * `disclose` is carried through untouched to the report sheet. It is the one message the reporter
 * long-pressed, and nothing here can widen it into two.
 */
export default function PersonActions(props: OverlayProps & {
    personId: string;
    ai?: boolean;
    disclose?: { conversationId: string; messageId: string; text: string; frankingKey: string };
    look?: MatchPlayer['look'];
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const social = useSocial();
        const chat = useChat();
        const overlay = useOverlay();
        const people = usePeople();
        const voice = useVoice();
        const { navigate } = useNavigate();

        const watched = untrack(() => useWatch().view());

        /** The live game the reader watches with this person in it: the one place NURA can be sent to a player from. */
        const matchId = watched !== null && watched.live && watched.match.players.some((one) => one.who === props.personId) ? watched.match.id : null;

        const donations = matchId === null ? null : useDonations();
        const [givable, setGivable] = createSignal(false);
        const readerMay = createMemo(() => (() =>
        {
            const now = donations?.state() ?? null;

            return now !== null && now.open ? now.may : null;
        })());
        const offered = createMemo(() =>
        {
            const readerMayNow = readerMay();
            return givable() && (readerMayNow === 'yes' || readerMayNow === 'donate-terms' || readerMayNow === 'donate-break');
        });
        const donationsOff = createMemo(() => donations?.state()?.open === false);
        onMount(() => {
            if (donations !== null && matchId !== null)
            {
                const unlisten = donations.listen();

                void donations.players(matchId).then((players) =>
                {
                    setGivable.set(players?.get(props.personId.toLowerCase()) === true);
                });

                return unlisten;
            }
        });
        const person = createMemo(() => people.byHandle(props.personId) ?? null);
        const hearing = createMemo(() => voice.table() !== null && voice.people().some((one) => one.who === props.personId && !one.me && one.talk));
        const level = createMemo(() => voice.volumeOf(props.personId));
        const silenced = createMemo(() => level() === 0);
        const name = createMemo(() =>
        {
            const personNow = person();
            return personNow === null ? props.personId : personNow.displayName.split(' ')[0];
        });
        const wearing = createMemo(() => props.look !== undefined && Object.values(props.look).some((id) => id !== undefined));
        const muted = createMemo(() => social.isMuted('person', props.personId));
        const blocked = createMemo(() => social.isBlocked(props.personId));
        const relation = createMemo(() => social.relation(props.personId));
        const asked = createMemo(() => social.incoming().find((request) => request.from === props.personId)?.id ?? '');
        const confirmBlock = async () =>
        {
            const yes = await overlay.open(
                ConfirmSheet,
                { title: locale.t('actions.blockConfirm', { name: name() }), lead: locale.t('actions.blockLead'), confirm: locale.t('actions.block', { name: name() }), destructive: true },
                { label: locale.t('actions.blockConfirm', { name: name() }) }
            ).closed;
            if (yes === true)
            {
                void attempt(social.block(props.personId), { kind: 'warning', text: locale.t('actions.blocked', { name: name() }) });
            }
        };

        const confirmUnfriend = async () =>
        {
            const yes = await overlay.open(
                ConfirmSheet,
                { title: locale.t('actions.unfriendConfirm', { name: name() }), lead: locale.t('actions.unfriendLead'), confirm: locale.t('actions.unfriend', { name: name() }), destructive: true },
                { label: locale.t('actions.unfriendConfirm', { name: name() }) }
            ).closed;
            if (yes === true)
            {
                void attempt(social.remove(props.personId), { kind: 'info', text: locale.t('actions.unfriended', { name: name() }) });
            }
        };

        const copyHandle = async () =>
        {
            const handle = `@${ person()?.handle ?? props.personId }`;
            await copyText(handle, 'actions.handleCopied');
        };
        const actions = createMemo(() => (() =>
        {
            const befriend: Action[] = relation() === 'none'
                ? [{ id: 'add', icon: 'friend-add', label: locale.t('person.add'), run: () => void attempt(social.add(props.personId), locale.t('person.added')) }]
                : (relation() === 'outgoing'
                    ? [{ id: 'withdraw', icon: 'clock', label: locale.t('person.withdraw'), run: () => void attempt(social.withdraw(props.personId)) }]
                    : (relation() === 'incoming'
                        ? [{ id: 'accept', icon: 'friend-check', label: locale.t('actions.accept', { name: name() }), run: () => void attempt(social.accept(asked())) }]
                        : []));
            const give: Action[] = offered() && matchId !== null
                ? [{
                    id: 'donate',
                    icon: 'coins',
                    label: locale.t('donate.action', { name: name() }),
                    run: () =>
                    {
                        props.close();
                        void giveTo(matchId, props.personId, name());
                    }
                }]
                : (donationsOff() ? [{ id: 'donate', icon: 'coins', label: locale.t('donate.action', { name: name() }), off: locale.t('off.donations'), run: () => undefined }] : []);
            const play: Action[] = relation() === 'friend'
                ? [{
                    id: 'play',
                    icon: 'play',
                    label: locale.t('party.sheet.title', { name: name() }),
                    run: () => playWith(props.personId, true)
                }, {
                    id: 'call',
                    icon: 'call',
                    label: locale.t('call.action', { name: name() }),
                    run: () => void placeCall(chat.openDirect(props.personId))
                }]
                : [];
            const message: Action[] = relation() === 'blocked'
                ? []
                : [{
                    id: 'message',
                    icon: 'chats',
                    label: locale.t('person.message'),
                    run: () =>
                    {
                        props.close();
                        void attempt(chat.openDirect(props.personId).then((id) => navigate(`/app/chats/${ id }`)), undefined, whyMessage);
                    }
                }];
            const profile: Action = {
                id: 'profile',
                icon: 'me',
                label: locale.t('chat.viewProfile'),
                run: () =>
                {
                    props.close();
                    navigate(`/app/people/${ person()?.handle ?? props.personId }`);
                }
            };
            const copy: Action = {
                id: 'handle',
                icon: 'at',
                label: locale.t('actions.copyHandle'),
                run: () => void copyHandle()
            };

            if (relation() === 'me')
            {
                return [profile, copy];
            }

            const list: Action[] = [
                profile,
                ...give,
                ...play,
                ...message,
                ...befriend,
                copy,
                {
                    id: 'mute',
                    icon: muted() ? 'sound' : 'sound-off',
                    label: locale.t(muted() ? 'actions.unmute' : 'actions.mute', { name: name() }),
                    run: () =>
                    {
                        void attempt(social.toggleMute('person', props.personId), { kind: 'info', text: locale.t(muted() ? 'actions.unmuted' : 'actions.muted', { name: name() }) });
                    }
                },
                {
                    id: 'report',
                    icon: 'report',
                    label: locale.t('actions.report', { name: name() }),
                    danger: true,
                    run: () =>
                    {
                        props.close();
                        overlay.open(
                            ReportSheet,
                            { personId: props.personId, ...(props.disclose === undefined ? {} : { disclose: props.disclose }) },
                            { label: locale.t('report.title', { name: name() }) }
                        );
                    }
                }
            ];

            if (relation() === 'friend')
            {
                list.push({
                    id: 'unfriend',
                    icon: 'friend-remove',
                    label: locale.t('actions.unfriend', { name: name() }),
                    danger: true,
                    run: () => void confirmUnfriend()
                });
            }

            list.push(blocked()
                ? {
                    id: 'unblock',
                    icon: 'friend-check',
                    label: locale.t('actions.unblock', { name: name() }),
                    run: () =>
                    {
                        void attempt(social.unblock(props.personId), locale.t('actions.unblocked', { name: name() }));
                    }
                }
                : {
                    id: 'block',
                    icon: 'block',
                    label: locale.t('actions.block', { name: name() }),
                    danger: true,
                    run: () => void confirmBlock()
                });

            return list;
        })());

        return h('div', { class: 'flex flex-col gap-1 p-3' },
            h('header', { class: 'flex items-center gap-3 px-2 pb-2 pt-1' },
                Avatar({ get person() { return person(); }, size: 'md' }),
                h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                    AiBadge({ get ai() { return props.ai ?? person()?.ai; } }),
                    h('span', { class: 'truncate text-ui-md font-semibold text-text', dir: 'auto' },
                        () =>
                        {
                            const personNow = person();
                            return personNow === null ? props.personId : personNow.displayName;
                        }
                    ),
                    h('span', { class: 'truncate text-ui-xs text-muted', dir: 'ltr' },
                        '@',
                        () => person()?.handle ?? props.personId
                    )
                ),
                IconButton({
                    icon: 'close',
                    get label() { return locale.t('common.close'); },
                    variant: 'ghost',
                    onClick: () => props.close()
                })
            ),
            Show({
                get when() { return hearing(); },
                children: () => h('section',
                    {
                        class: 'mx-1 mb-1 flex items-end gap-2 rounded-tile border border-line bg-field px-3 pb-1 pt-2.5',
                        'aria-label': () => locale.t('voice.title')
                    },
                    Slider({
                        class: 'min-w-0 flex-1',
                        get value() { return level(); },
                        get min() { return 0; },
                        get max() { return LOUDEST; },
                        get ticks() { return [1]; },
                        get step() { return 0.05; },
                        get label() { return locale.t('voice.volumeOf', { name: name() }); },
                        get valueText() { return locale.n(level(), { style: 'percent' }); },
                        onChange: (value) => voice.setLevel(props.personId, value)
                    }),
                    IconButton({
                        get icon() { return silenced() ? 'sound-off' : 'sound'; },
                        get label()
                        {
                            return locale.t(silenced() ? 'voice.unsilence' : 'voice.silence', { name: name() });
                        },
                        variant: 'ghost',
                        get pressed() { return silenced(); },
                        onClick: () => voice.silence(props.personId)
                    })
                )
            }),
            Show({
                get when() { return wearing(); },
                children: () => LazyWornLooks({
                    get look() { return props.look!; },
                    get name() { return name(); },
                    onOpen: () => props.close()
                })
            }),
            h('ul', { class: 'flex flex-col gap-0.5' },
                For({
                    get each() { return actions(); },
                    key: (action) => action.id,
                    children: (action) => h('li', {},
                        h('button',
                            {
                                type: 'button',
                                class: () =>
                                {
                                    const actionNow = action();
                                    return [
                                        'flex min-h-12 w-full items-center gap-3 rounded-tile px-3 text-start text-ui-md transition-colors',
                                        actionNow.off === undefined
                                            ? 'cursor-pointer hover:bg-raised/70'
                                            : 'cursor-default opacity-70',
                                        actionNow.danger === true ? 'text-danger' : 'text-text'
                                    ].join(' ');
                                },
                                'aria-disabled': () => action().off === undefined ? undefined : 'true',
                                'data-off': () => action().off === undefined ? undefined : 'donations',
                                onClick: () =>
                                {
                                    action().run();
                                    if (action().id !== 'message' && action().id !== 'profile' && action().id !== 'report' && action().id !== 'donate')
                                    {
                                        props.close();
                                    }
                                }
                            },
                            Icon({ get name() { return action().icon; }, get size() { return 18; } }),
                            h('span', { class: 'flex min-w-0 flex-col' },
                                h('span', {}, () => action().label),
                                Show({
                                    get when() { return action().off !== undefined; },
                                    children: () => h('span', { class: 'text-ui-xs text-gold' }, () => action().off)
                                })
                            )
                        )
                    )
                })
            )
        );
    });
}
