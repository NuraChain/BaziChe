import type { GameId } from '../../../shared/data/games.ts';
import { Link, onMount, createMemo, h, Show, componentScope } from 'azerothjs';

import type { Conversation } from '../data/chat.ts';
import { attachHold } from '../../../shared/lib/hold.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useChat } from '../stores/chat.store.ts';
import { useCatalogue } from '../../games/stores/catalogue.store.ts';
import { useDevice } from '../../../shared/stores/device.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useSocial } from '../../social/stores/social.store.ts';
import { useGroups } from '../../groups/stores/groups.store.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import Tooltip from '../../../shared/ui/tooltip.component.ts';
import type { MenuPoint } from './actions.ts';
import ChatFace from './chat-face.component.ts';
import { gameNameOf, groupNameOf, titleOf } from './chat-title.ts';
import { stampOf } from './chat-time.ts';
import { plainOf } from '../lib/markdown.ts';
import { gistOf } from './gist.ts';
import { lineSaid } from './line-said.ts';
import { STATUS_ICON, STATUS_WORDS } from './status.ts';

export default function ChatListItem(props: {
    conversation: Conversation;
    me: string;

    /** The moment its time is said against, which the list moves on once a minute. */
    now: number;
    active?: boolean;
    folded?: boolean;
    onHold?: () => void;
    onMenu?: (at: MenuPoint) => void;

    /** Its menu is open, so the row is marked as the one it acts on. */
    menued?: boolean;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const catalogue = useCatalogue();

        const gameName = (game: GameId) => locale.t(catalogue.byId(game).nameKey);
        const social = useSocial();
        const chat = useChat();
        const groups = useGroups();
        const people = usePeople();
        const device = useDevice();

        let row: HTMLElement | null = null;
        onMount(() => {
            if (row === null || props.onHold === undefined)
            {
                return;
            }
            return attachHold(row, () => props.onHold?.());
        });
        /** A right click opens the conversation's menu at the pointer; a finger holds the row for its sheet. */
        const menu = (event: MouseEvent) =>
        {
            if (props.onMenu === undefined || device.coarse())
            {
                return;
            }

            event.preventDefault();
            props.onMenu({ x: event.clientX, y: event.clientY });
        };

        const nameOf = (handle: string) =>
        {
            const person = people.byHandle(handle);

            return person === null ? handle : locale.text(person.displayName);
        };
        const title = createMemo(() => locale.text(titleOf(props.conversation, props.me, people.byHandle, { group: groupNameOf(props.conversation, groups.byId), game: gameNameOf(props.conversation, gameName) })));
        const folded = createMemo(() => props.folded === true);
        const last = createMemo(() => chat.lastOf(props.conversation.id));
        const starred = createMemo(() => chat.pinned(props.conversation.id));
        const unread = createMemo(() => chat.unread(props.conversation.id));
        const typing = createMemo(() => chat.typing(props.conversation.id));
        const muted = createMemo(() => social.isMuted('conversation', props.conversation.id));
        const said = createMemo(() =>
        {
            const lastNow = last();
            return lastNow !== undefined && (lastNow.kind === 'text' || lastNow.kind === 'voice' || lastNow.kind === 'file') && lastNow.from === props.me && lastNow.locked === undefined;
        });
        const seen = createMemo(() => last()?.read === true);
        const status = createMemo(() => last()?.outgoing ?? (seen() ? 'read' : 'sent'));
        const stamp = createMemo(() =>
        {
            const lastNow = last();
            return lastNow === undefined ? '' : stampOf(locale, lastNow.at, props.now);
        });
        /** What the reader left unsent here, said in place of the last line while they are elsewhere. */
        const draft = createMemo(() => props.active === true ? '' : chat.draft(props.conversation.id).trim());
        const drafted = createMemo(() => draft() !== '' && typing().length === 0);
        const spoken = createMemo(() => !drafted() && typing().length === 0 && last()?.kind === 'voice');
        const preview = createMemo(() => (() =>
        {
            if (typing().length > 0)
            {
                const who = people.byHandle(typing()[0]);
                return `${ who === null ? '' : `${ who.displayName.split(' ')[0] } ` }${ locale.t('chats.typing') }`;
            }
            if (drafted())
            {
                return plainOf(draft(), locale.t('chat.spoilerPreview'));
            }
            if (last() === undefined)
            {
                return locale.t(props.conversation.quiet ? 'chat.emptyQuiet' : 'chat.empty');
            }
            if (last()!.kind !== 'text' && last()!.kind !== 'voice' && last()!.kind !== 'file')
            {
                const line = last()!.line === undefined ? '' : lineSaid(last()!.line!, props.me, nameOf, locale);
                if (line !== '')
                {
                    return line;
                }
                return locale.t(last()!.kind === 'invite'
                    ? 'chats.invitePreview'
                    : (last()!.kind === 'result' ? 'chats.resultPreview' : 'chats.systemPreview'));
            }
            const body = gistOf(last()!, locale);
            return last()!.from === props.me ? `${ locale.t('chats.you') }${ body }` : body;
        })());

        return h('span', { class: 'contents', ref: (element: HTMLSpanElement) => row = element, onContextmenu: menu },
            Link({
                get to() { return `/app/chats/${ props.conversation.id }`; },
                class: () => [
                folded()
                    ? 'relative flex h-14 w-14 items-center justify-center rounded-tile'
                    : 'flex min-h-16 items-center gap-3 rounded-tile px-2 py-2.5',
                'transition-colors duration-150 hover:bg-raised/60',
                props.onHold === undefined ? '' : 'holdable',
                props.active === true ? 'bg-raised' : (props.menued === true ? 'bg-raised/60' : '')
            ].filter(Boolean).join(' '),
                get 'aria-label'() { return folded() ? title() : undefined; },
                get 'data-face'() { return folded() ? '' : undefined; },
                prefetch: 'viewport',
                children: () => [
                    Tooltip({
                        get label() { return folded() ? title() : ''; },
                        side: 'end',
                        class: 'flex shrink-0',
                        children: () => ChatFace({ get conversation() { return props.conversation; }, get me() { return props.me; } })
                    }),
                    h('span', { class: () => folded() ? 'hidden' : 'flex min-w-0 flex-1 flex-col gap-0.5' },
                        h('span', { class: 'flex items-center gap-1.5' },
                            h('span',
                                {
                                    dir: 'auto',
                                    class: () => [
                                        'truncate text-ui-md',
                                        unread() > 0 ? 'font-bold text-text' : 'font-semibold text-text'
                                    ].join(' ')
                                },
                                () => title()
                            ),
                            Show({
                                get when() { return starred(); },
                                children: () => Icon({ name: 'star', get size() { return 12; }, class: 'shrink-0 text-accent' })
                            }),
                            Show({
                                get when() { return muted(); },
                                children: () => Icon({ name: 'sound-off', get size() { return 12; }, class: 'shrink-0 text-faint' })
                            })
                        ),
                        h('span',
                            {
                                class: () => [
                                    'truncate text-ui-sm',
                                    typing().length > 0
                                        ? 'text-live'
                                        : unread() > 0 && !drafted() ? 'text-text' : 'text-muted'
                                ].join(' ')
                            },
                            Show({
                                get when() { return drafted(); },
                                children: () => h('span', { class: 'me-1 text-danger', 'data-draft': true },
                                    () => locale.t('chats.draft')
                                )
                            }),
                            Show({
                                get when() { return spoken(); },
                                children: () => Icon({
                                    name: 'voice',
                                    get size() { return 13; },
                                    class: 'me-1 inline-block align-[-2px]'
                                })
                            }),
                            h('span', { dir: 'auto' }, () => preview())
                        )
                    ),
                    h('span',
                        {
                            class: () => folded()
                                ? 'absolute -end-0.5 -top-0.5'
                                : 'flex shrink-0 flex-col items-end gap-1'
                        },
                        Show({
                            get when() { return last(); },
                            children: (spoken) => h('span',
                                {
                                    class: () => folded()
                                        ? 'hidden'
                                        : 'flex items-center gap-1 text-ui-2xs text-faint'
                                },
                                Show({
                                    get when() { return said(); },
                                    children: () => h('span',
                                        {
                                            class: () => seen()
                                                ? 'flex text-accent'
                                                : status() === 'failed' ? 'flex text-danger' : 'flex',
                                            'data-status': () => status()
                                        },
                                        Icon({ get name() { return STATUS_ICON[status()]; }, get size() { return 14; } }),
                                        h('span', { class: 'sr-only' }, () => locale.t(STATUS_WORDS[status()]))
                                    )
                                }),
                                h('time', { datetime: () => new Date(spoken().at).toISOString() }, () => stamp())
                            )
                        }),
                        Show({
                            get when() { return unread() > 0; },
                            children: () => Show({
                                get when() { return muted(); },
                                fallback: () => Badge({
                                    get count() { return unread(); },
                                    tone: 'accent',
                                    get label() { return locale.plural('common.unread', unread()); }
                                }),
                                children: () => Badge({
                                    dot: true,
                                    tone: 'neutral',
                                    get label() { return locale.plural('common.unread', unread()); }
                                })
                            })
                        })
                    )
                ]
            })
        );
    });
}
