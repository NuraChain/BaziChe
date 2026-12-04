import { createMemo, createSignal, onMount, createEffect, h, Show, Switch, For, Match, componentScope, useNavigate, useQuery, untrack } from 'azerothjs';

import type { GameId } from '../../../shared/data/games.ts';

import type { MenuPoint } from './actions.ts';
import LazyCallHistory from '../../calls/components/lazy-call-history.component.ts';
import ChannelList from '../../channels/components/channel-list.component.ts';
import ChatActions from './chat-actions.component.ts';
import ChatListItem from './chat-list-item.component.ts';
import { gameNameOf, groupNameOf, titleOf } from './chat-title.ts';
import ConversationMenu from './conversation-menu.component.ts';
import Button from '../../../shared/ui/button.ts';
import EmptyState from '../../../shared/ui/empty-state.ts';
import IconButton from '../../../shared/ui/icon-button.ts';
import LoadMore from '../../../shared/ui/load-more.ts';
import PageHeader from '../../../shared/ui/page-header.ts';
import SearchInput from '../../../shared/ui/search-input.ts';
import SearchToggle from '../../../shared/ui/search-toggle.ts';
import Skeleton from '../../../shared/ui/skeleton.ts';
import Tabs from '../../../shared/ui/tabs.ts';
import { flip, motion, type MotionKit } from '../../../shared/lib/motion.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { FIRST_TAB, SEARCH_FIELD, keyboardTo } from '../../../shared/lib/way-back.ts';
import { fold } from '../../../shared/lib/search.service.ts';
import { useDevice } from '../../../shared/stores/device.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useChat } from '../stores/chat.store.ts';
import { useCatalogue } from '../../games/stores/catalogue.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useChannels } from '../../channels/stores/channels.store.ts';
import { useGroups } from '../../groups/stores/groups.store.ts';
import Contacts from '../../social/components/contacts.component.ts';
import FriendRequests from '../../social/components/friend-requests.component.ts';
import SuggestionStrip from '../../social/components/suggestion-strip.component.ts';
import GroupsToJoin from '../../groups/components/groups-to-join.component.ts';
import { addFriend } from '../../social/lib/add-friend.ts';
import { openGroupForm } from '../../groups/lib/group-form.ts';
import { useSettings } from '../../account/stores/settings.store.ts';
import { useSocial } from '../../social/stores/social.store.ts';

/** The tabs a link can open the list on, as `/app/chats?tab=requests`. */
const TABS = ['all', 'direct', 'groups', 'contacts', 'requests', 'games', 'channels', 'calls'];

const kept = { tab: 'all', scroll: 0 };

const MINUTE_MS = 60_000;

/**
 * `title` is for the Chats page: the list then carries the page's heading, with its search as an icon
 * across from it that opens into a field, instead of a field always open over the tabs.
 */
export default function ChatList(props: { active?: string; pane?: boolean; folded?: boolean; title?: string; class?: string } = {})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const catalogue = useCatalogue();
        const chat = useChat();
        const overlay = useOverlay();
        const groups = useGroups();
        const channels = useChannels();
        const people = usePeople();
        const device = useDevice();
        const social = useSocial();
        const address = useQuery();
        const { navigate } = useNavigate();

        const gameName = (game: GameId) => locale.t(catalogue.byId(game).nameKey);
        const pane = createMemo(() => props.pane === true);
        const folded = createMemo(() => props.folded === true);
        const searching = createMemo(() => !folded());
        const asked = () => TABS.find((one) => one === address().tab);
        const [tab, setTab] = createSignal(untrack(asked) ?? (props.pane === true ? kept.tab : 'all'));
        // A link that names a tab (a friend request's notice) opens it even when the list is already showing.
        createEffect(() => {
            const named = asked();

            if (named !== undefined)
            {
                untrack(() => setTab.set(named));
            }
        });
        const [query, setQuery] = createSignal('');
        const [menu, setMenu] = createSignal(null as { id: string; at: MenuPoint } | null);
        /** What a row's time is measured against: a line of today says its time until midnight, then its weekday. */
        const [now, setNow] = createSignal(runtime().clock.now());
        let scroller: HTMLElement | null = null;

        let rows: HTMLElement | null = null;

        let kit: MotionKit | null = null;

        const tops = new Map<string, number>();

        const hold = () =>
        {
            kept.scroll = scroller?.scrollTop ?? kept.scroll;
        };
        onMount(() => {
            void motion().then((loaded) => kit = loaded).catch(() => undefined);

            const untick = runtime().clock.every(MINUTE_MS, () => setNow.set(runtime().clock.now()));

            if (scroller === null)
            {
                return untick;
            }
            scroller.scrollTop = kept.scroll;
            scroller.addEventListener('scroll', hold, { passive: true });
            return () =>
            {
                untick();
                scroller?.removeEventListener('scroll', hold);
            };
        });
        const choose = (id: string) =>
        {
            setTab.set(id);
            if (pane())
            {
                kept.tab = id;
            }
        };
        const all = createMemo(() => chat.conversations());
        const loading = createMemo(() => chat.listLoading() && all().length === 0);
        const failed = createMemo(() => chat.listError() !== null);
        const lost = createMemo(() => failed() && all().length === 0);
        const mine = createMemo(() => chat.me());
        const needle = createMemo(() => folded() ? '' : fold(query()));
        const filtered = createMemo(() => (() =>
        {
            const byTab = all().filter((conversation) => { const tabNow = tab(); return folded() || tabNow === 'all'
                || (tabNow === 'direct' && conversation.kind === 'direct')
                || (tabNow === 'groups' && conversation.kind === 'group')
                || (tabNow === 'games' && conversation.kind === 'game'); });
            const matched = needle() === ''
                ? byTab
                : byTab.filter((conversation) =>
                {
                    const last = chat.lastOf(conversation.id);
                    return fold(locale.text(titleOf(conversation, mine(), people.byHandle, { group: groupNameOf(conversation, groups.byId), game: gameNameOf(conversation, gameName) }))).includes(needle())
                        || (last !== undefined && fold(locale.text(last.text)).includes(needle()));
                });
            return [...matched].sort((a, b) =>
            {
                const pinA = chat.pinned(a.id);
                const pinB = chat.pinned(b.id);
                if (pinA !== pinB)
                {
                    return pinA ? -1 : 1;
                }
                return (chat.lastOf(b.id)?.at ?? 0) - (chat.lastOf(a.id)?.at ?? 0);
            });
        })());
        const none = createMemo(() => filtered().length === 0);
        const older = createMemo(() => chat.hasMoreConversations() && query() === '' && !folded());
        const quietly = createMemo(() => none() && !folded());
        const nothingYet = createMemo(() => quietly() && all().length === 0);
        const nothingFound = createMemo(() => quietly() && all().length > 0 && needle() !== '');
        const nothingHere = createMemo(() => quietly() && all().length > 0 && needle() === '');
        let head: HTMLElement | null = null;

        const clearSearch = () =>
        {
            keyboardTo(head, SEARCH_FIELD);
            setQuery.set('');
        };

        const showEveryChat = () =>
        {
            keyboardTo(head, FIRST_TAB);
            choose('all');
        };
        const failedQuietly = createMemo(() => lost() && !folded());
        const failedFolded = createMemo(() => lost() && folded());
        createEffect(() => {
            const order = filtered().map((conversation) => conversation.id).join('|');

            if (order !== '')
            {
                requestAnimationFrame(() => (rows === null ? undefined : flip(rows, tops, kit, device.reducedMotion())));
            }
        });
        const settings = useSettings();
        const tabs = createMemo(() => [
            { id: 'all', label: locale.t('chats.tab.all'), count: chat.totalUnread() },
            { id: 'direct', label: locale.t('chats.tab.direct') },
            { id: 'groups', label: locale.t('chats.tab.groups') },
            { id: 'contacts', label: locale.t('chats.tab.contacts'), count: social.friends().length },
            { id: 'requests', label: locale.t('chats.tab.requests'), count: social.incoming().length },
            { id: 'games', label: locale.t('chats.tab.games') },
            { id: 'channels', label: locale.t('chats.tab.channels'), count: channels.unread() },
            { id: 'calls', label: locale.t('chats.tab.calls') }
        ]);
        /**
         * The tabs in the order the person dragged them into, kept in the settings: a tab the saved order
         * does not name (one added since) goes at the end, and a name no tab has any more is dropped.
         */
        const items = createMemo(() =>
        {
            const saved = settings.settings().chatTabs;
            const place = (id: string) => { const at = saved.indexOf(id); return at < 0 ? saved.length + TABS.indexOf(id) : at; };

            return [...tabs()].sort((a, b) => place(a.id) - place(b.id));
        });
        const reorderTabs = (ids: string[]) => settings.update({ chatTabs: ids });
        /** The Channels tab draws the channels instead of the rooms, and Calls the calls; a folded list keeps the rooms. */
        const channelled = createMemo(() => tab() === 'channels' && !folded());
        const called = createMemo(() => tab() === 'calls' && !folded());
        const contacted = createMemo(() => tab() === 'contacts' && !folded());
        const requested = createMemo(() => tab() === 'requests' && !folded());
        const roomed = createMemo(() => !channelled() && !called() && !contacted() && !requested());
        const grouping = createMemo(() => tab() === 'groups' && !folded());
        /** The Groups tab with nothing in it, where starting a group is the empty list's own action rather than a button above it. */
        const groupless = createMemo(() => grouping() && (nothingYet() || nothingHere()));
        const makeGroup = () => openGroupForm(navigate);
        /** Set while the heading's search is open; adding and finding people step aside to give it the room. */
        const [seeking, setSeeking] = createSignal(false);
        /** Adding a friend and finding people, which the Friends page held before Chats took in its tabs, beside the search. */
        const reach = () => h('div', { class: 'flex items-center gap-2' },
            Show({
                get when() { return !seeking(); },
                children: () => [
                    IconButton({
                        icon: 'friend-add',
                        get label() { return locale.t('person.add'); },
                        variant: 'ghost',
                        size: 'lg',
                        tip: true,
                        get onClick() { return addFriend; }
                    }),
                    IconButton({
                        icon: 'discover',
                        get label() { return locale.t('friends.discover'); },
                        variant: 'ghost',
                        size: 'lg',
                        tip: true,
                        to: '/app/discover'
                    })
                ]
            }),
            SearchToggle({
                get value() { return query(); },
                onInput: (value) => setQuery.set(value),
                get placeholder() { return locale.t('chats.search'); },
                get label() { return locale.t('chats.search'); },
                onOpen: (open) => setSeeking.set(open)
            })
        );

        return h('div', { class: () => [ 'flex min-h-0 flex-col', props.class ?? '' ].filter(Boolean).join(' ') },
            Show({
                get when() { return searching(); },
                children: () => h('div',
                    { ref: (element: HTMLDivElement) => head = element, class: () => pane() ? 'shrink-0 px-3' : '' },
                    Show({
                        get when() { return props.title !== undefined; },
                        fallback: () => SearchInput({
                            get value() { return query(); },
                            onInput: (value) => setQuery.set(value),
                            get placeholder() { return locale.t('chats.search'); },
                            get label() { return locale.t('chats.search'); },
                            class: 'mb-3'
                        }),
                        children: () => PageHeader({
                            get title() { return props.title ?? ''; },
                            actions: reach(),
                            inline: true
                        })
                    }),
                    SuggestionStrip({ class: 'mb-4' }),
                    Tabs({
                        get items() { return items(); },
                        get value() { return tab(); },
                        get label() { return locale.t('app.nav.chats'); },
                        class: 'mb-2',
                        get onChange() { return choose; },
                        onReorder: reorderTabs
                    })
                )
            }),
            Show({
                get when() { return channelled(); },
                children: () => h('div', { class: () => pane() ? 'min-h-0 flex-1 overflow-y-auto' : '' },
                    ChannelList({ get pane() { return pane(); } })
                )
            }),
            Show({
                get when() { return contacted(); },
                children: () => h('div', { class: () => pane() ? 'min-h-0 flex-1 overflow-y-auto' : '' },
                    Contacts({ get pane() { return pane(); } })
                )
            }),
            Show({
                get when() { return requested(); },
                children: () => h('div', { class: () => pane() ? 'min-h-0 flex-1 overflow-y-auto' : '' },
                    FriendRequests({ get pane() { return pane(); } })
                )
            }),
            Show({
                get when() { return called(); },
                children: () => h('div', { class: () => pane() ? 'min-h-0 flex-1 overflow-y-auto' : '' },
                    LazyCallHistory({ get pane() { return pane(); } })
                )
            }),
            h('div',
                {
                    ref: (element: HTMLDivElement) => scroller = pane() ? element : null,
                    class: () => [ pane() ? 'min-h-0 flex-1 overflow-y-auto px-2 pb-3' : '', roomed() ? '' : 'hidden' ].filter(Boolean).join(' ')
                },
                Show({
                    get when() { return grouping() && !groupless(); },
                    children: () => Button({
                        variant: 'outline',
                        size: 'sm',
                        leading: 'add',
                        class: 'mb-3',
                        onClick: makeGroup,
                        children: () => locale.t('groups.create')
                    })
                }),
                Switch({
                    fallback: () => [
                        h('ul',
                            {
                                ref: (element: HTMLUListElement) => rows = element,
                                class: () => folded()
                                    ? 'flex flex-col items-center gap-1'
                                    : pane()
                                        ? 'flex flex-col gap-0.5'
                                        : 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-1.5',
                                'aria-label': () => locale.t('app.nav.chats')
                            },
                            For({
                                get each() { return filtered(); },
                                key: (conversation) => conversation.id,
                                children: (conversation) => h('li', { 'data-flip': () => conversation().id },
                                    ChatListItem({
                                        get conversation() { return conversation(); },
                                        get me() { return mine(); },
                                        get now() { return now(); },
                                        get active() { return conversation().id === props.active; },
                                        get folded() { return folded(); },
                                        onHold: () => overlay.open(
                                            ChatActions,
                                            { conversationId: conversation().id },
                                            { label: locale.t('chats.actions') }
                                        ),
                                        onMenu: (at: MenuPoint) => setMenu.set({ id: conversation().id, at }),
                                        get menued() { return menu()?.id === conversation().id; }
                                    })
                                )
                            })
                        ),
                        Show({
                            get when() { return older(); },
                            children: () => LoadMore({
                                get label() { return locale.t('chats.older'); },
                                get loading() { return chat.listLoading(); },
                                class: 'pt-3',
                                onMore: () => chat.moreConversations()
                            })
                        })
                    ],
                    children: () => [
                        Match({
                            get when() { return loading(); },
                            children: () => h('ul',
                                {
                                    class: 'flex flex-col gap-0.5',
                                    'aria-busy': 'true',
                                    'data-reading': true,
                                    'aria-label': () => locale.t('common.loading')
                                },
                                For({
                                    get each() { return [0, 1, 2, 3, 4]; },
                                    key: (row) => row,
                                    children: (row) => h('li', { class: 'flex items-center gap-3 rounded-tile px-3 py-3' },
                                        Skeleton({ class: 'h-11 w-11 shrink-0 rounded-full' }),
                                        Show({
                                            get when() { return searching(); },
                                            children: () => h('span', { class: 'flex min-w-0 flex-1 flex-col gap-2' },
                                                Skeleton({ class: 'h-3.5 w-32' }),
                                                Skeleton({
                                                    get class() { return row() % 2 === 0 ? 'h-3 w-56' : 'h-3 w-40'; }
                                                })
                                            )
                                        })
                                    )
                                })
                            )
                        }),
                        Match({
                            get when() { return failedFolded(); },
                            children: () => h('div', { class: 'flex justify-center py-3' },
                                IconButton({
                                    icon: 'refresh',
                                    get label() { return locale.t('chats.loadFailed'); },
                                    variant: 'ghost',
                                    tipSide: 'end',
                                    onClick: () => void chat.refresh()
                                })
                            )
                        }),
                        Match({
                            get when() { return failedQuietly(); },
                            children: () => EmptyState({
                                icon: 'refresh',
                                get title() { return locale.t('chats.loadFailed'); },
                                get lead() { return locale.t('chats.loadFailedLead'); },
                                get action() { return locale.t('common.retry'); },
                                onAction: () => void chat.refresh(),
                                class: 'py-10'
                            })
                        }),
                        Match({
                            get when() { return nothingYet(); },
                            children: () => EmptyState({
                                icon: 'chats',
                                get title() { return locale.t('chats.empty'); },
                                get lead() { return locale.t('chats.emptyLead'); },
                                get action() { return locale.t(groupless() ? 'groups.create' : 'friends.discover'); },
                                get to() { return groupless() ? undefined : '/app/discover'; },
                                get onAction() { return groupless() ? makeGroup : undefined; },
                                class: 'py-10'
                            })
                        }),
                        Match({
                            get when() { return nothingFound(); },
                            children: () => EmptyState({
                                icon: 'search',
                                get title() { return locale.t('search.empty', { query: query().trim() }); },
                                get action() { return locale.t('search.clearQuery'); },
                                wayBack: true,
                                get onAction() { return clearSearch; },
                                class: 'py-10'
                            })
                        }),
                        Match({
                            get when() { return nothingHere(); },
                            children: () => EmptyState({
                                icon: 'chats',
                                get title() { return locale.t('chats.emptyFiltered'); },
                                get action() { return locale.t(groupless() ? 'groups.create' : 'chats.showAll'); },
                                get wayBack() { return !groupless(); },
                                get onAction() { return groupless() ? makeGroup : showEveryChat; },
                                class: 'py-10'
                            })
                        })
                    ]
                }),
                Show({
                    get when() { return grouping(); },
                    children: () => GroupsToJoin({ class: 'mt-6' })
                })
            ),
            Show({
                get when() { return menu(); },
                children: (open) => ConversationMenu({
                    get conversationId() { return open().id; },
                    get at() { return open().at; },
                    onClose: () => setMenu.set(null)
                })
            })
        );
    });
}
