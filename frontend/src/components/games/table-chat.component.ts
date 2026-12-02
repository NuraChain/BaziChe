import { untrack, createMemo, createSignal, createEffect, onMount, h, Show, For, componentScope } from 'azerothjs';

import Rail from '../../shared/ui/rail.component.ts';
import { attachStick, centreOn } from '../../lib/stick.ts';
import { threadRows } from '../../features/chat/lib/thread.ts';
import { sendBlockOf } from '../../lib/seal-state.ts';
import { haptic } from '../../lib/haptics.ts';
import { aboutPerson } from '../../features/social/lib/person-menu.ts';
import { sealSentenceOf } from '../../features/chat/components/chat-title.ts';
import SealNotice from '../../features/chat/components/seal-notice.component.ts';
import QuietNote from '../../features/chat/components/quiet-note.component.ts';
import DayDivider from '../../features/chat/components/day-divider.component.ts';
import MessageBubble from '../../features/chat/components/message-bubble.component.ts';
import MessageMenu from '../../features/chat/components/message-menu.component.ts';
import { deleteAsked, type LineHandlers, type MenuPoint } from '../../features/chat/components/actions.ts';
import Composer from '../../features/chat/components/composer.component.ts';
import ConfirmSheet from '../../shared/ui/confirm-sheet.component.ts';
import ChessMoves from './chess-moves.component.ts';
import type { Message } from '../../features/chat/data/chat.ts';
import { gistOf } from '../../features/chat/components/gist.ts';
import { useOverlay } from '../../stores/overlay.store.ts';
import { ludoOf } from '../../data/match.ts';
import { usePeople } from '../../features/social/stores/people.store.ts';
import { useChat } from '../../features/chat/stores/chat.store.ts';
import { useDevices } from '../../features/account/stores/devices.store.ts';
import { useLobby } from '../../stores/lobby.store.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import { useBoard } from '../../stores/match.store.ts';
import { useSeal } from '../../stores/seal.store.ts';
import { useSocial } from '../../features/social/stores/social.store.ts';
import { useToasts } from '../../stores/toasts.store.ts';
import { LOUDEST, useVoice } from '../../features/calls/stores/voice.store.ts';
import type { MessageKey } from '../../locales/en.ts';
import Avatar from '../../shared/ui/avatar.component.ts';
import Badge from '../../shared/ui/badge.component.ts';
import Button from '../../shared/ui/button.component.ts';
import Icon from '../../shared/icons/icon.component.ts';
import IconButton from '../../shared/ui/icon-button.component.ts';
import Slider from '../../shared/ui/slider.component.ts';
import Segmented, { type SegmentItem } from '../../shared/ui/segmented.component.ts';
import { CHAT_WELL } from '../../shared/ui/variants.ts';
import { nextMissForfeits } from '../../../../backend/src/contract.ts';

const QUICK: readonly MessageKey[] = ['play.quick.luck', 'play.quick.nice', 'play.quick.gg', 'play.quick.go'];

export default function TableChat(props: {
    conversationId: string;
    onClose?: () => void;
    onResize?: () => void;
    wide?: boolean;
    closeIcon?: 'panel-close' | 'close';
    class?: string;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const lobby = useLobby();
        const board = useBoard();
        const chat = useChat();
        const people = usePeople();
        const seal = useSeal();
        const devices = useDevices();
        const toasts = useToasts();
        const overlay = useOverlay();
        const voice = useVoice();
        const social = useSocial();
        const voiced = createMemo(() => voice.people());
        const voiceOf = (who: string) => voiced().find((person) => person.who === who);

        const hearable = (who: string) =>
            voice.table() !== null && voiceOf(who)?.me === false && voiceOf(who)?.talk === true ? who : null;

        const calling = (who: string) => voiceOf(who) ?? null;

        const silenceable = (who: string) => (voice.table() !== null && voiceOf(who)?.me === false ? voiceOf(who) ?? null : null);

        const voiceLine = (who: string) =>
        {
            const person = voiceOf(who);

            if (person === undefined)
            {
                return '';
            }

            if (!person.talk)
            {
                return locale.t('voice.apart');
            }

            if (person.link === 'failed')
            {
                return locale.t('voice.failed');
            }

            if (person.link !== 'connected')
            {
                return locale.t('voice.connecting');
            }

            if (person.speaking)
            {
                return locale.t('voice.speaking');
            }

            return locale.t(person.muted ? 'voice.muted' : 'voice.inCall');
        };
        const [draft, setDraft] = createSignal('');
        const [near, setNear] = createSignal(true);
        const [tab, setTab] = createSignal('chat');
        let list: HTMLElement | null = null;

        let unstick: (() => void) | null = null;

        let opened = '';
        const apart = createMemo(() => (lobby.table()?.chairs ?? []).some((chair) => chair.who !== undefined && social.apart(chair.who)));
        createEffect(() => {
            const id = props.conversationId;

            if (apart())
            {
                if (opened !== '' && untrack(chat.openId) === opened)
                {
                    chat.closeThread();
                }
            }
            else if (id !== '')
            {
                opened = id;
                chat.openThread(id);
            }
        });
        onMount(() => {
            return () =>
            {
                unstick?.();

                if (untrack(chat.openId) === opened)
                {
                    chat.closeThread();
                }
            };
        });
        const watch = (element: HTMLElement | null) =>
        {
            unstick?.();
            unstick = null;
            list = element;

            if (element !== null)
            {
                unstick = attachStick(element, (value) => setNear.set(value));
                element.scrollTop = element.scrollHeight;
            }
        };
        const all = createMemo(() => chat.messages());
        const messages = createMemo(() => all().filter((message) => message.kind !== 'deleted'));
        const rows = createMemo(() => threadRows(messages()));
        createEffect(() => {
            const tail = messages()[messages().length - 1]?.id ?? '';

            if (list !== null && untrack(() => near()) && tail !== '')
            {
                list.scrollTop = list.scrollHeight;
            }
        });
        const stop = createMemo(() => sendBlockOf({
            sealability: seal.sealability(),
            readiness: devices.readiness(),
            known: devices.known(),
            pending: seal.loading()
        }));
        const said = (sending: Promise<void>) =>
        {
            void sending.then(() => haptic('tick')).catch((error) =>
            {
                toasts.show({ kind: 'warning', text: sealSentenceOf(error, locale.t), dedupe: 'table-chat-send' });
            });
        };

        const post = (text: string) => said(chat.send(props.conversationId, text));

        const retry = (message: Message) => said(chat.retry(message));

        const discard = (message: Message) => chat.discard(message);

        const send = () =>
        {
            const text = draft().trim();
            if (text === '' || stop() !== null)
            {
                return;
            }
            setDraft.set('');
            post(text);
        };

        const quick = (key: MessageKey) =>
        {
            if (stop() === null)
            {
                post(locale.t(key));
            }
        };

        const nameOf = (handle: string) =>
        {
            if (handle === lobby.me())
            {
                return locale.t('match.you');
            }

            const person = people.byHandle(handle);

            return person === null ? handle : locale.text(person.displayName);
        };

        const warn = (error: unknown) =>
        {
            toasts.show({ kind: 'error', text: sealSentenceOf(error, locale.t), dedupe: 'table-chat-act' });
        };

        const quoteOf = (quoted: string) => all().find((message) => message.id === quoted);

        const reply = (message: Message) =>
        {
            chat.cancelEdit(props.conversationId);
            chat.setReplyTo(props.conversationId, message);
            requestAnimationFrame(() => list?.closest('section')?.querySelector<HTMLTextAreaElement>('textarea')?.focus());
        };

        /** Puts a line of the reader's in the composer to be changed, the caret after its last word. */
        const edit = (message: Message) =>
        {
            chat.beginEdit(props.conversationId, message);
            requestAnimationFrame(() =>
            {
                const field = list?.closest('section')?.querySelector<HTMLTextAreaElement>('textarea');

                field?.focus();
                field?.setSelectionRange(field.value.length, field.value.length);
            });
        };

        /** Up in an empty composer: the reader's newest line that may still be changed. */
        const editLast = () =>
        {
            const last = [...messages()].reverse().find((message) => chat.editable(message));

            if (last !== undefined)
            {
                edit(last);
            }
        };

        const save = () =>
        {
            void chat.saveEdit(props.conversationId).then(() => haptic('tick')).catch(warn);
        };
        const editingNow = createMemo(() => chat.editing(props.conversationId));
        const setDraftHere = (value: string) =>
        {
            setDraft.set(value);
        };

        const react = (message: Message, emoji: string) =>
        {
            void chat.react(message, emoji).then(() => haptic('tick')).catch(warn);
        };

        const jump = (quoted: string) =>
        {
            const target = list?.querySelector(`[data-message="${ quoted }"]`);

            if (target === null || target === undefined)
            {
                toasts.show({ kind: 'info', text: locale.t(quoteOf(quoted)?.kind === 'deleted' ? 'chat.quoteDeleted' : 'chat.quoteMissing'), dedupe: 'table-chat-jump' });
                return;
            }

            const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

            if (list !== null)
            {
                setNear.set(centreOn(list, target, !still));
            }
            target.querySelector('.bubble')?.animate(
                [{ boxShadow: '0 0 0 3px var(--color-accent)' }, { boxShadow: '0 0 0 3px transparent' }],
                { duration: still ? 1 : 1400, easing: 'ease-out' }
            );
        };

        const remove = async (message: Message) =>
        {
            const asked = deleteAsked(message, locale.t);
            const yes = await overlay.open(ConfirmSheet, { ...asked, destructive: true }, { label: asked.title }).closed;

            if (yes === true)
            {
                await chat.remove(message).catch(warn);
            }
        };

        /** What can be done with a line at the table, for its sheet and its menu alike. */
        const handlersOf = (message: Message): LineHandlers => { const quietNow = quiet(); return ({
            ...(quietNow ? {} : { onReply: () => reply(message) }),
            ...(quietNow || !chat.editable(message) ? {} : { onEdit: () => edit(message) }),
            onDelete: () => void remove(message)
        }); };

        const actions = (message: Message, pick?: boolean) =>
        {
            void import('../../features/chat/components/message-actions.component.ts').then((module) => overlay.open(
                module.default,
                { message, me: lobby.me(), pick: pick === true, onReact: (emoji: string) => react(message, emoji), ...handlersOf(message) },
                { label: locale.t('chat.messageActions') }
            ));
        };
        const [menu, setMenu] = createSignal(null as { message: Message; at: MenuPoint; anchor: HTMLElement } | null);
        const openMenu = (message: Message, at: MenuPoint, anchor: HTMLElement) =>
        {
            setMenu.set({ message, at, anchor });
        };
        const replying = createMemo(() => chat.replyTo(props.conversationId));
        const table = createMemo(() => lobby.table());
        const quiet = createMemo(() => table()?.chat === false);
        const lost = createMemo(() => chat.threadError() !== null && messages().length === 0);
        const unread = createMemo(() => apart() || lost());
        const noticed = createMemo(() => !quiet() && !unread() && !seal.loading() && stop() !== null);
        const shut = createMemo(() => !quiet() && stop() !== null);
        const inviting = createMemo(() => !shut());
        const hushed = createMemo(() => messages().length === 0 && !unread() && !chat.threadLoading());
        const match = createMemo(() => board.match());
        const live = createMemo(() =>
        {
            const matchNow = match();
            return matchNow !== null && matchNow.tableId === table()?.id ? matchNow : null;
        });
        const yards = createMemo(() =>
        {
            const liveNow = live();
            return liveNow === null ? [] : ludoOf(liveNow)?.seats ?? [];
        });
        const chessGame = createMemo(() =>
        {
            const liveNow = live();
            return liveNow !== null && liveNow.game === 'chess';
        });
        const scored = createMemo(() => tab() === 'moves' && chessGame() ? live() : null);
        const players = createMemo(() => (table()?.chairs ?? [])
            .filter((chair) => chair.who !== undefined)
            .map((chair) =>
            {
                const player = live()?.players.find((one) => one.seat === chair.seat);
                const yard = yards().find((one) => one.seat === chair.seat);

                return {
                    seat: chair.seat,
                    who: chair.who!,
                    host: chair.host,
                    ready: chair.ready,
                    turn: live() !== null && live()!.finishedAt === undefined && live()!.turn === chair.seat,
                    colour: yard?.colour,
                    home: yard?.home,
                    timeouts: player?.timeouts ?? 0
                };
            }));

        return h('section',
            {
                class: () => [ 'table-panel flex min-h-0 flex-col bg-field', props.class ?? '' ].filter(Boolean).join(' '),
                'aria-label': () => locale.t('play.table.chat')
            },
            h('header', { class: 'flex shrink-0 items-center gap-2 border-b border-line px-3 py-2.5' },
                Segmented({
                    get items(): SegmentItem[]
                    {
                        return [
                            { id: 'chat', label: locale.t('play.tab.chat'), icon: 'chats' },
                            { id: 'players', label: locale.t('play.tab.players'), icon: 'people' },
                            ...(chessGame() ? [{ id: 'moves', label: locale.t('play.tab.moves'), icon: 'history' as const }] : [])
                        ];
                    },
                    get value() { return tab(); },
                    get label() { return locale.t('play.table.chat'); },
                    onChange: (next) => setTab.set(next),
                    class: 'min-w-0 flex-1',
                    block: true
                }),
                h('span', { class: 'flex shrink-0 items-center gap-0.5' },
                    Show({
                        get when() { return props.onResize !== undefined; },
                        children: () => IconButton({
                            get icon() { return props.wide === true ? 'compact' : 'expand'; },
                            get label()
                            {
                                return locale.t(
                                    props.wide === true ? 'play.table.chatCompact' : 'play.table.chatExpand'
                                );
                            },
                            variant: 'ghost',
                            size: 'sm',
                            get pressed() { return props.wide === true; },
                            onClick: () => props.onResize?.()
                        })
                    }),
                    Show({
                        get when() { return props.onClose !== undefined; },
                        children: () => IconButton({
                            get icon() { return props.closeIcon ?? 'panel-close'; },
                            get label() { return locale.t('play.table.chatHide'); },
                            variant: 'ghost',
                            size: 'sm',
                            get flip() { return (props.closeIcon ?? 'panel-close') === 'panel-close'; },
                            onClick: () => props.onClose?.()
                        })
                    })
                )
            ),
            Show({
                get when() { return tab() === 'chat'; },
                children: () => h('div', { class: 'flex min-h-0 flex-1 flex-col' },
                    h('ul',
                        {
                            'aria-live': 'polite',
                            ref: (element: HTMLUListElement) => watch(element),
                            class: [
                                CHAT_WELL,
                                '@container/thread flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden px-3 py-3 [&>li:first-child]:mt-auto'
                            ].join(' ')
                        },
                        Show({
                            get when() { return unread(); },
                            children: () => h('li',
                                {
                                    class: 'm-auto flex max-w-[16rem] flex-col items-center gap-2 px-2 py-8 text-center',
                                    'data-unread': () => apart() ? 'apart' : 'lost'
                                },
                                h('span',
                                    {
                                        class: 'flex h-11 w-11 items-center justify-center rounded-full bg-accent/12 text-accent'
                                    },
                                    Icon({ name: 'chat-off', get size() { return 20; } })
                                ),
                                h('p', { class: 'text-ui-sm font-semibold text-text' },
                                    () => locale.t(apart() ? 'play.table.apart' : 'chat.loadFailed')
                                ),
                                Show({
                                    get when() { return apart(); },
                                    fallback: () => Button({
                                        variant: 'outline',
                                        size: 'sm',
                                        onClick: () => void chat.refresh(),
                                        children: () => locale.t('common.retry')
                                    }),
                                    children: () => h('p', { class: 'text-ui-xs text-muted' },
                                        () => locale.t('play.table.apartLead')
                                    )
                                })
                            )
                        }),
                        Show({
                            get when() { return hushed(); },
                            children: () => h('li',
                                { class: 'm-auto flex max-w-[16rem] flex-col items-center gap-2 px-2 py-8 text-center' },
                                h('span',
                                    {
                                        class: 'flex h-11 w-11 items-center justify-center rounded-full bg-accent/12 text-accent'
                                    },
                                    Icon({
                                        get name() { return quiet() ? 'chat-off' : 'chats'; },
                                        get size() { return 20; }
                                    })
                                ),
                                h('p', { class: 'text-ui-sm font-semibold text-text' },
                                    () => locale.t(
                                        quiet() ? 'play.table.quiet' : shut() ? 'chat.emptyShut' : 'chat.empty'
                                    )
                                ),
                                Show({
                                    get when() { return inviting(); },
                                    children: () => h('p', { class: 'text-ui-xs text-muted' },
                                        () => locale.t(quiet() ? 'play.table.quietLead' : 'play.table.chatLead')
                                    )
                                })
                            )
                        }),
                        For({
                            get each() { return rows(); },
                            key: (row) => row.message.id,
                            children: (row) => h('li', { class: () => row().first ? 'pt-3 first:pt-0' : 'pt-0.5' },
                                Show({
                                    get when()
                                    {
                                        const rowNow = row();
                                        return rowNow.day ? rowNow.message.at : null;
                                    },
                                    children: (at) => DayDivider({ get at() { return at(); } })
                                }),
                                MessageBubble({
                                    get message() { return row().message; },
                                    get items() { return row().items; },
                                    get me() { return lobby.me(); },
                                    get first() { return row().first; },
                                    get last() { return row().last; },
                                    avatar: true,
                                    get onActions() { return quiet() ? undefined : actions; },
                                    get onMenu() { return quiet() ? undefined : openMenu; },
                                    get onReply() { return quiet() ? undefined : reply; },
                                    get onReact() { return quiet() ? undefined : react; },
                                    get onRetry() { return retry; },
                                    get onDiscard() { return discard; },
                                    get quoteOf() { return quoteOf; },
                                    get onJump() { return jump; },
                                    get replying() { return replying()?.id === row().message.id; },
                                    get menued() { return menu()?.message.id === row().message.id; }
                                })
                            )
                        })
                    ),
                    Show({
                        get when() { return noticed(); },
                        children: () => h('div',
                            {
                                class: 'min-h-12 shrink overflow-y-auto border-t border-line px-3 pt-2',
                                'data-yield': true
                            },
                            SealNotice({ get stop() { return stop(); } })
                        )
                    }),
                    Show({
                        get when() { return quiet() && messages().length > 0; },
                        children: () => h('div', { class: 'shrink-0 border-t border-line p-3' }, QuietNote())
                    }),
                    h('div',
                        {
                            class: () => quiet() || unread()
                                ? 'hidden'
                                : 'shrink-0 border-t border-line px-3 pb-3 pt-2.5'
                        },
                        Show({
                            get when() { return stop() === null; },
                            children: () => Rail({
                                class: '-mx-3 mb-2',
                                inner: 'px-3',
                                children: () => h('ul',
                                    { class: 'flex shrink-0 gap-1.5', 'aria-label': () => locale.t('play.quick.label') },
                                    For({
                                        get each() { return [...QUICK]; },
                                        key: (key) => key,
                                        children: (key) => h('li', { class: 'shrink-0' },
                                            h('button',
                                                {
                                                    type: 'button',
                                                    class: 'flex min-h-8 cursor-pointer items-center rounded-full border border-line bg-sunk px-3 text-ui-xs font-medium text-muted transition-colors hover:border-accent/60 hover:text-text coarse:min-h-11',
                                                    onClick: () => quick(key())
                                                },
                                                () => locale.t(key())
                                            )
                                        )
                                    })
                                )
                            })
                        }),
                        Composer({
                            compact: true,
                            get value()
                            {
                                const editingNowNow = editingNow();
                                return editingNowNow === null ? draft() : editingNowNow.text;
                            },
                            get disabled() { return stop() !== null; },
                            get placeholder() { return locale.t('play.table.say'); },
                            get maxlength() { return 240; },
                            get record() { return props.conversationId; },
                            get reply()
                            {
                                const replyingNow = replying();
                                return replyingNow === null
                                    ? null
                                    : {
                                        name: replyingNow.from === lobby.me()
                                            ? locale.t('chat.yourself')
                                            : nameOf(replyingNow.from),
                                        text: gistOf(replyingNow, locale)
                                    };
                            },
                            get editing() { return editingNow()?.message.text ?? null; },
                            onCancelReply: () => chat.setReplyTo(props.conversationId, null),
                            onCancelEdit: () => chat.cancelEdit(props.conversationId),
                            get onUp() { return editLast; },
                            onInput: (value) => editingNow() === null
                                ? setDraftHere(value)
                                : chat.editText(props.conversationId, value),
                            onSend: () => editingNow() === null ? send() : save()
                        })
                    )
                )
            }),
            Show({
                get when() { return tab() === 'players'; },
                children: () => h('ul',
                    {
                        class: 'flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto p-3',
                        'aria-label': () => locale.t('play.tab.players')
                    },
                    For({
                        get each() { return players(); },
                        key: (row) => row.seat,
                        children: (row) => h('li',
                            {
                                class: () => [
                                    'relative flex flex-wrap items-center gap-3 rounded-tile border px-3 py-2.5 transition-colors',
                                    row().turn ? 'border-accent/60 bg-accent/10' : 'border-line bg-sunk/60'
                                ].join(' '),
                                'aria-current': () => row().turn ? 'true' : undefined
                            },
                            h('span',
                                {
                                    class: () => [ 'relative flex shrink-0 rounded-full transition-shadow duration-150', voiceOf(row().who)?.speaking === true ? 'ring-2 ring-live ring-offset-2 ring-offset-field' : '' ].filter(Boolean).join(' '),
                                    style: () =>
                                    {
                                        const rowNow = row();
                                        return rowNow.colour === undefined
                                            ? ''
                                            : `--ink: var(--ludo-${ rowNow.colour })`;
                                    }
                                },
                                Avatar({ get person() { return people.byHandle(row().who) ?? null; }, size: 'md' }),
                                Show({
                                    get when() { return row().colour !== undefined; },
                                    children: () => h('span',
                                        {
                                            class: 'absolute -bottom-0.5 -end-0.5 h-3.5 w-3.5 rounded-full ring-2 ring-field',
                                            style: 'background: var(--ink)',
                                            'aria-hidden': 'true'
                                        }
                                    )
                                })
                            ),
                            h('span', { class: 'flex min-w-0 flex-1 flex-col gap-0.5' },
                                h('span', { class: 'flex min-w-0 items-center gap-1.5' },
                                    Show({
                                        get when() { return row().who !== lobby.me(); },
                                        fallback: () => h('span', { class: 'truncate text-ui-sm font-semibold text-text', dir: 'auto' },
                                            () => nameOf(row().who)
                                        ),
                                        children: () => h('button',
                                            {
                                                type: 'button',
                                                class: 'min-w-0 cursor-pointer truncate text-start text-ui-sm font-semibold text-text before:absolute before:inset-0 before:rounded-tile hover:before:bg-white/5',
                                                dir: 'auto',
                                                'aria-haspopup': 'dialog',
                                                'aria-label': () => locale.t(
                                                    'actions.about',
                                                    { name: nameOf(row().who) }
                                                ),
                                                onClick: () => aboutPerson(row().who)
                                            },
                                            () => nameOf(row().who)
                                        )
                                    }),
                                    Show({
                                        get when() { return row().host; },
                                        children: () => Icon({
                                            name: 'crest-crown',
                                            get size() { return 12; },
                                            class: 'shrink-0 text-gold'
                                        })
                                    })
                                ),
                                h('span',
                                    {
                                        class: () => [
                                            'text-ui-2xs',
                                            row().turn ? 'font-semibold text-accent' : 'text-muted'
                                        ].join(' ')
                                    },
                                    () =>
                                    {
                                        const rowNow = row();
                                        return rowNow.turn
                                            ? locale.t('play.players.turn')
                                            : live() === null
                                                ? locale.t(rowNow.ready ? 'play.players.ready' : 'play.players.waiting')
                                                : locale.t('play.players.waiting');
                                    }
                                )
                            ),
                            Show({
                                get when() { return calling(row().who); },
                                children: (caller) => h('span',
                                    {
                                        class: () =>
                                        {
                                            const callerNow = caller();
                                            return [
                                                'relative flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-ui-2xs font-semibold',
                                                !callerNow.talk || callerNow.link === 'failed'
                                                    ? 'bg-danger/12 text-danger'
                                                    : callerNow.speaking
                                                        ? 'bg-live/15 text-live'
                                                        : 'bg-raised text-muted'
                                            ].join(' ');
                                        },
                                        title: () => voiceLine(row().who)
                                    },
                                    Icon({
                                        get name() { return caller().muted ? 'voice-off' : 'voice'; },
                                        get size() { return 12; }
                                    }),
                                    h('span',
                                        {
                                            class: () =>
                                            {
                                                const callerNow = caller();
                                                return !callerNow.talk || callerNow.link === 'failed' ? '' : 'sr-only';
                                            }
                                        },
                                        () => voiceLine(row().who)
                                    )
                                )
                            }),
                            Show({
                                get when() { return silenceable(row().who); },
                                children: (caller) => IconButton({
                                    get icon() { return caller().silenced ? 'sound-off' : 'sound'; },
                                    get label()
                                    {
                                        return locale.t(
                                            caller().silenced ? 'voice.unsilence' : 'voice.silence',
                                            { name: nameOf(row().who) }
                                        );
                                    },
                                    variant: 'ghost',
                                    size: 'sm',
                                    get pressed() { return caller().silenced; },
                                    onClick: () => voice.silence(row().who)
                                })
                            }),
                            Show({
                                get when() { return row().timeouts > 0; },
                                children: () => Badge({
                                    dot: true,
                                    get text()
                                    {
                                        const rowNow = row();
                                        return locale.plural(
                                            nextMissForfeits(rowNow.timeouts) ? 'match.missed.last' : 'match.missed',
                                            rowNow.timeouts
                                        );
                                    },
                                    tone: 'danger'
                                })
                            }),
                            Show({
                                get when() { return row().home !== undefined; },
                                children: () => h('span',
                                    {
                                        class: 'flex shrink-0 items-center gap-1',
                                        role: 'img',
                                        style: () => `--ink: var(--ludo-${ row().colour })`,
                                        'aria-label': () => locale.plural('match.tokens', row().home!)
                                    },
                                    For({
                                        get each() { return [0, 1, 2, 3]; },
                                        key: (pip) => pip,
                                        children: (pip) => h('span',
                                            {
                                                class: 'flex-none rounded-[999px] border-[color:color-mix(in_oklab,var(--ink)_75%,transparent)] data-[home=true]:border-[color:var(--ink)] data-[home=true]:bg-(--ink) data-[home=true]:[box-shadow:0_0_6px_-1px_var(--ink)] inline-[0.7rem] block-[0.7rem] border-2',
                                                'aria-hidden': 'true',
                                                'data-home': () => pip() < row().home! ? 'true' : 'false'
                                            }
                                        )
                                    })
                                )
                            }),
                            Show({
                                get when() { return hearable(row().who); },
                                children: (who) => h('div', { class: 'relative basis-full' },
                                    Slider({
                                        get value() { return voice.volumeOf(who()); },
                                        get min() { return 0; },
                                        get max() { return LOUDEST; },
                                        get ticks() { return [1]; },
                                        get step() { return 0.05; },
                                        get label() { return locale.t('voice.volumeOf', { name: nameOf(who()) }); },
                                        get valueText()
                                        {
                                            return locale.n(voice.volumeOf(who()), { style: 'percent' });
                                        },
                                        onChange: (value) => voice.setLevel(who(), value)
                                    })
                                )
                            })
                        )
                    })
                )
            }),
            Show({ get when() { return scored(); }, children: (game) => ChessMoves({ get match() { return game(); } }) }),
            Show({
                get when() { return menu(); },
                children: (open) => MessageMenu({
                    get at() { return open().at; },
                    get anchor() { return open().anchor; },
                    get message() { return open().message; },
                    get me() { return lobby.me(); },
                    get handlers() { return handlersOf(open().message); },
                    onReact: (emoji: string) => react(open().message, emoji),
                    onClose: () => setMenu.set(null)
                })
            })
        );
    });
}
