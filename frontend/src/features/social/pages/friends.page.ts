import { useHead, useNavigate, useQuery, createMemo, createSignal, createEffect, onMount, Show, h, For, componentScope } from 'azerothjs';

import Page from '../../../shared/ui/page.component.ts';
import PageHeader from '../../../shared/ui/page-header.component.ts';
import FriendRow from '../components/friend-row.component.ts';
import GroupCard from '../../groups/components/group-card.component.ts';
import UserCard from '../components/user-card.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import Pagination from '../../../shared/ui/pagination.component.ts';
import SearchInput from '../../../shared/ui/search-input.component.ts';
import SectionHeading from '../../../shared/ui/section-heading.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import Tabs from '../../../shared/ui/tabs.component.ts';
import type { Person } from '../../../shared/data/person.ts';
import { usePeople } from '../stores/people.store.ts';
import { useChat } from '../../chat/stores/chat.store.ts';
import { useConnection } from '../../../shared/api/connection.store.ts';
import { useGroups } from '../../groups/stores/groups.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePresence } from '../stores/presence.store.ts';
import { useDevice } from '../../../shared/stores/device.store.ts';
import { useSocial } from '../stores/social.store.ts';
import { playWith } from '../../games/lib/play-with.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { whyMessage } from '../../chat/lib/message-refusal.ts';
import { pagingFor, visible } from '../../../shared/lib/pagination.ts';
import { usePageParams } from '../../../shared/lib/page-param.ts';
import { SEARCH_FIELD, keyboardTo } from '../../../shared/lib/way-back.ts';
import { namesOf, narrowed, SEARCH_FROM } from '../../../shared/lib/search.service.ts';
import { addFriend } from '../lib/add-friend.ts';
import { openGroupForm } from '../../groups/lib/group-form.ts';

const LIST_PAGE = 12;
const SUGGEST_PAGE = 8;

const TABS = ['all', 'online', 'requests', 'suggestions', 'groups'];

export default function FriendsPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const social = useSocial();
        const presence = usePresence();
        const groups = useGroups();
        const device = useDevice();
        const chat = useChat();
        const people = usePeople();
        const connection = useConnection();
        const { navigate, replace } = useNavigate();
        const address = useQuery();

        useHead({ title: () => locale.t('app.nav.friends') });

        const pages = usePageParams(['page']);
        const listPage = createMemo(() => pages.page('page'));
        const [query, setQuery] = createSignal('');
        const suggestPage = createMemo(() => pages.page('page'));
        const tab = createMemo(() => TABS.find((one) => one === address().tab) ?? 'all');
        const show = (id: string) => replace(id === 'all' ? '/app/friends' : `/app/friends?tab=${ id }`);
        createEffect(() => {
            void tab();
            setQuery.set('');
        });
        const roomy = createMemo(() => device.posture() !== 'phone');
        const paging = createMemo(() => pagingFor(!roomy()));
        const peopleOf = (ids: readonly string[]): Person[] => ids
            .map((id) => people.byHandle(id))
            .filter((person): person is Person => person !== null);
        const friends = createMemo(() => peopleOf(social.friends()));
        const online = createMemo(() => friends().filter((person) => presence.isOnline(person.id)));
        const graph = createMemo(() => social.reading('graph'));
        const read = createMemo(() => graph() === 'read');
        const cut = createMemo(() => connection.state() === 'unreached' || connection.state() === 'offline');
        const heard = createMemo(() => tab() !== 'online' || friends().length === 0 || presence.ready());
        const waiting = createMemo(() => graph() === 'reading' || (read() && !heard() && !cut()));
        const blind = createMemo(() => read() && !heard() && cut());
        const incoming = createMemo(() => social.incoming());
        const outgoing = createMemo(() => social.outgoing());
        onMount(() => {
            social.want('suggestions');
            groups.want();
        });
        const allSuggestions = createMemo(() => social.suggestions());
        const suggestions = createMemo(() => visible(allSuggestions(), SUGGEST_PAGE, suggestPage(), paging()));
        const items = createMemo(() => [
            { id: 'all', label: locale.t('friends.tab.all'), count: friends().length },
            { id: 'online', label: locale.t('friends.tab.online'), count: online().length },
            { id: 'requests', label: locale.t('friends.tab.requests'), count: incoming().length },
            { id: 'suggestions', label: locale.t('friends.tab.suggestions') },
            { id: 'groups', label: locale.t('groups.title'), count: groups.mine().length }
        ]);
        const pool = createMemo(() => tab() === 'online' ? online() : friends());
        const found = createMemo(() => narrowed(pool(), query(), namesOf));
        const listed = createMemo(() => visible(found(), LIST_PAGE, listPage(), paging()));
        const browsing = createMemo(() =>
        {
            const tabNow = tab();
            return tabNow === 'all' || tabNow === 'online';
        });
        const graphed = createMemo(() => browsing() || tab() === 'requests');
        const asking = createMemo(() => graphed() && waiting());
        const refused = createMemo(() => graphed() && graph() === 'failed');
        const unseen = createMemo(() => browsing() && blind());
        const shown = createMemo(() => browsing() && read() && heard());
        const searchable = createMemo(() => browsing() && read() && friends().length > SEARCH_FROM);
        const unmatched = createMemo(() => shown() && pool().length > 0 && found().length === 0);
        const listing = createMemo(() => shown() && (pool().length === 0 || found().length > 0));
        const requesting = createMemo(() => tab() === 'requests' && read());
        const suggestionsRead = createMemo(() => social.reading('suggestions'));
        const suggesting = createMemo(() => tab() === 'suggestions' && suggestionsRead() === 'read');
        const suggestionsAsking = createMemo(() => tab() === 'suggestions' && suggestionsRead() === 'reading');
        const suggestionsRefused = createMemo(() => tab() === 'suggestions' && suggestionsRead() === 'failed');
        const peopled = createMemo(() => pool().length > 0);
        const asked = createMemo(() => incoming().length > 0 || outgoing().length > 0);
        const received = createMemo(() => incoming().length > 0);
        const pending = createMemo(() => outgoing().length > 0);
        const suggested = createMemo(() => allSuggestions().length > 0);
        const grouped = createMemo(() => groups.mine().length > 0);
        const discoverable = createMemo(() => groups.elsewhere().length > 0);
        const mineRead = createMemo(() => groups.reading('mine'));
        const elsewhereRead = createMemo(() => groups.reading('elsewhere'));
        const ungrouped = createMemo(() => mineRead() === 'read' && !grouped());
        const undiscovered = createMemo(() => elsewhereRead() === 'read' && !discoverable());
        const mineWaiting = createMemo(() => mineRead() === 'reading');
        const mineRefused = createMemo(() => mineRead() === 'failed');
        const elsewhereWaiting = createMemo(() => elsewhereRead() === 'reading');
        const elsewhereRefused = createMemo(() => elsewhereRead() === 'failed');
        const search = (value: string) =>
        {
            setQuery.set(value);
            pages.turn('page', 1);
        };

        let searchBox: HTMLElement | null = null;

        const clearSearch = () =>
        {
            keyboardTo(searchBox, SEARCH_FIELD);
            search('');
        };

        const play = (person: Person) => playWith(person.id, true);

        const message = (person: Person) =>
        {
            void attempt(chat.openDirect(person.id).then((id) => navigate(`/app/chats/${ id }`)), undefined, whyMessage);
        };

        const makeGroup = () => openGroupForm(navigate);

        return Page({
            get label() { return locale.t('app.nav.friends'); },
            onRefresh: () =>
            {
                void social.refresh();
                presence.refresh();
            },
            children: () => [
                PageHeader({
                    get title() { return locale.t('app.nav.friends'); },
                    get lead() { return locale.t('friends.lead'); },
                    get actions()
                    {
                        return [
                            Button({
                                variant: 'primary',
                                size: 'sm',
                                leading: 'friend-add',
                                get onClick() { return addFriend; },
                                children: () => locale.t('person.add')
                            }),
                            Button({
                                variant: 'outline',
                                size: 'sm',
                                leading: 'discover',
                                to: '/app/discover',
                                children: () => locale.t('friends.discover')
                            })
                        ];
                    }
                }),
                Tabs({
                    get items() { return items(); },
                    get value() { return tab(); },
                    get label() { return locale.t('app.nav.friends'); },
                    class: 'mb-4',
                    get onChange() { return show; }
                }),
                Show({
                    get when() { return asking(); },
                    children: () => h('div',
                        {
                            class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-3',
                            'data-reading': true
                        },
                        h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                        Skeleton({ avatar: true, class: 'py-3' }),
                        Skeleton({ avatar: true, class: 'py-3' }),
                        Skeleton({ avatar: true, class: 'py-3' })
                    )
                }),
                Show({
                    get when() { return refused(); },
                    children: () => ErrorState({
                        get error() { return social.failure('graph'); },
                        onRetry: () => void social.refresh(),
                        class: 'py-10'
                    })
                }),
                Show({
                    get when() { return unseen(); },
                    children: () => EmptyState({
                        icon: 'people',
                        get title() { return locale.t('shell.friends.unknown'); },
                        class: 'py-10'
                    })
                }),
                Show({
                    get when() { return searchable(); },
                    children: () => h('div', { class: 'mb-3', ref: (element: HTMLDivElement) => searchBox = element },
                        SearchInput({
                            get value() { return query(); },
                            get onInput() { return search; },
                            get placeholder() { return locale.t('create.search'); },
                            get label() { return locale.t('create.search'); }
                        })
                    )
                }),
                Show({
                    get when() { return unmatched(); },
                    children: () => EmptyState({
                        icon: 'search',
                        get title() { return locale.t('search.empty', { query: query().trim() }); },
                        get lead() { return locale.t('search.emptyLead'); },
                        get action() { return locale.t('search.clearQuery'); },
                        wayBack: true,
                        get onAction() { return clearSearch; },
                        class: 'py-10'
                    })
                }),
                Show({
                    get when() { return listing(); },
                    children: () => Show({
                        get when() { return peopled(); },
                        fallback: () => EmptyState({
                            icon: 'people',
                            get title()
                            {
                                return locale.t(tab() === 'online' ? 'friends.empty.online' : 'friends.empty.all');
                            },
                            get lead()
                            {
                                return locale.t(
                                    tab() === 'online' ? 'friends.empty.onlineLead' : 'friends.empty.allLead'
                                );
                            },
                            get action() { return locale.t('friends.tab.suggestions'); },
                            onAction: () => show('suggestions'),
                            class: 'py-10'
                        }),
                        children: () => h('ul',
                            {
                                class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-2',
                                'aria-label': () => locale.t('friends.tab.all')
                            },
                            For({
                                get each() { return listed(); },
                                key: (person) => person.id,
                                children: (person) => h('li', {},
                                    FriendRow({
                                        get person() { return person(); },
                                        get actions()
                                        {
                                            return [
                                                Button({
                                                    variant: 'secondary',
                                                    size: 'sm',
                                                    leading: 'play',
                                                    class: 'whitespace-nowrap',
                                                    onClick: () => play(person()),
                                                    children: () => locale.t('person.play')
                                                }),
                                                Show({
                                                    get when() { return roomy(); },
                                                    children: () => IconButton({
                                                        icon: 'chats',
                                                        get label() { return locale.t('person.message'); },
                                                        variant: 'ghost',
                                                        size: 'sm',
                                                        onClick: () => message(person())
                                                    })
                                                })
                                            ];
                                        }
                                    })
                                )
                            })
                        )
                    })
                }),
                Show({
                    get when() { return browsing(); },
                    children: () => Pagination({
                        get total() { return found().length; },
                        get size() { return LIST_PAGE; },
                        get page() { return listPage(); },
                        get mode() { return paging(); },
                        get label() { return locale.t('friends.tab.all'); },
                        onPage: (page) => pages.turn('page', page)
                    })
                }),
                Show({
                    get when() { return requesting(); },
                    children: () => Show({
                        get when() { return asked(); },
                        fallback: () => EmptyState({
                            icon: 'friend-add',
                            get title() { return locale.t('friends.empty.requests'); },
                            class: 'py-10'
                        }),
                        children: () => h('div', { class: 'flex flex-col gap-6' },
                            Show({
                                get when() { return received(); },
                                children: () => h('ul',
                                    {
                                        class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-2',
                                        'aria-label': () => locale.t('friends.requests.incoming')
                                    },
                                    For({
                                        get each() { return incoming(); },
                                        key: (request) => request.id,
                                        children: (request) => h('li', {},
                                            Show({
                                                get when() { return people.byHandle(request().from); },
                                                children: (sender) => FriendRow({
                                                    get person() { return sender(); },
                                                    get subtitle()
                                                    {
                                                        return `${ locale.t('friends.requests.incoming') } · ${ locale.relative(request().at) }`;
                                                    },
                                                    get actions()
                                                    {
                                                        return [
                                                            Button({
                                                                variant: 'primary',
                                                                size: 'sm',
                                                                class: 'whitespace-nowrap',
                                                                onClick: () => void attempt(social.accept(request().id)),
                                                                children: () => locale.t('person.accept')
                                                            }),
                                                            Button({
                                                                variant: 'ghost',
                                                                size: 'sm',
                                                                class: 'whitespace-nowrap',
                                                                onClick: () => void attempt(social.decline(request().id)),
                                                                children: () => locale.t('person.decline')
                                                            })
                                                        ];
                                                    }
                                                })
                                            })
                                        )
                                    })
                                )
                            }),
                            Show({
                                get when() { return pending(); },
                                children: () => h('ul',
                                    {
                                        class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-2',
                                        'aria-label': () => locale.t('friends.requests.outgoing')
                                    },
                                    For({
                                        get each() { return outgoing(); },
                                        key: (request) => request.id,
                                        children: (request) => h('li', {},
                                            Show({
                                                get when() { return people.byHandle(request().to); },
                                                children: (sent) => FriendRow({
                                                    get person() { return sent(); },
                                                    get subtitle()
                                                    {
                                                        return `${ locale.t('friends.requests.outgoing') } · ${ locale.relative(request().at) }`;
                                                    },
                                                    get actions()
                                                    {
                                                        return Button({
                                                            variant: 'ghost',
                                                            size: 'sm',
                                                            class: 'whitespace-nowrap',
                                                            onClick: () => void attempt(social.withdraw(request().to)),
                                                            children: () => locale.t('person.withdraw')
                                                        });
                                                    }
                                                })
                                            })
                                        )
                                    })
                                )
                            })
                        )
                    })
                }),
                Show({
                    get when() { return suggestionsAsking(); },
                    children: () => h('div', { class: 'grid grid-cols-2 gap-3 @lg:grid-cols-3 @3xl:grid-cols-4', 'data-reading': true },
                        h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                        Skeleton({ get lines() { return 3; }, class: 'rounded-panel border border-line bg-field p-4' }),
                        Skeleton({ get lines() { return 3; }, class: 'rounded-panel border border-line bg-field p-4' }),
                        Skeleton({ get lines() { return 3; }, class: 'rounded-panel border border-line bg-field p-4' }),
                        Skeleton({ get lines() { return 3; }, class: 'rounded-panel border border-line bg-field p-4' })
                    )
                }),
                Show({
                    get when() { return suggestionsRefused(); },
                    children: () => ErrorState({
                        get error() { return social.failure('suggestions'); },
                        onRetry: () => void social.refresh(),
                        class: 'py-10'
                    })
                }),
                Show({
                    get when() { return suggesting(); },
                    children: () => Show({
                        get when() { return suggested(); },
                        fallback: () => EmptyState({
                            icon: 'discover',
                            get title() { return locale.t('friends.empty.suggestions'); },
                            class: 'py-10'
                        }),
                        children: () => h('ul',
                            {
                                class: 'grid grid-cols-2 gap-3 @lg:grid-cols-3 @3xl:grid-cols-4 @5xl:grid-cols-5 @7xl:grid-cols-6',
                                'aria-label': () => locale.t('friends.tab.suggestions')
                            },
                            For({
                                get each() { return suggestions(); },
                                key: (person) => person.id,
                                children: (person) => h('li', { class: 'flex min-w-0' },
                                    h('div', { class: 'flex-1' },
                                        UserCard({
                                            get person() { return person(); },
                                            onAdd: (id) => void attempt(social.add(id), locale.t('person.added'))
                                        })
                                    )
                                )
                            })
                        )
                    })
                }),
                Show({
                    get when() { return tab() === 'groups'; },
                    children: () => h('div', { class: 'flex flex-col gap-6' },
                        h('section', {},
                            SectionHeading({
                                get title() { return locale.t('groups.mine'); },
                                get actions()
                                {
                                    return Button({
                                        variant: 'ghost',
                                        size: 'sm',
                                        leading: 'add',
                                        get onClick() { return makeGroup; },
                                        children: () => locale.t('groups.create')
                                    });
                                }
                            }),
                            Show({
                                get when() { return mineWaiting(); },
                                children: () => h('div', { class: 'grid gap-2 @2xl:grid-cols-2', 'data-reading': true },
                                    h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                                    Skeleton({ avatar: true, class: 'rounded-panel border border-line bg-field p-4' }),
                                    Skeleton({ avatar: true, class: 'rounded-panel border border-line bg-field p-4' })
                                )
                            }),
                            Show({
                                get when() { return mineRefused(); },
                                children: () => ErrorState({
                                    get error() { return groups.failure('mine'); },
                                    onRetry: () => void groups.refresh(),
                                    class: 'py-10'
                                })
                            }),
                            Show({
                                get when() { return ungrouped(); },
                                children: () => EmptyState({
                                    icon: 'people',
                                    get title() { return locale.t('groups.none'); },
                                    get lead() { return locale.t('groups.noneLead'); },
                                    get action() { return locale.t('groups.create'); },
                                    get onAction() { return makeGroup; },
                                    class: 'py-10'
                                })
                            }),
                            Show({
                                get when() { return grouped(); },
                                children: () => h('ul',
                                    {
                                        class: 'grid gap-2 @2xl:grid-cols-2 @6xl:grid-cols-3',
                                        'aria-label': () => locale.t('groups.mine')
                                    },
                                    For({
                                        get each() { return groups.mine(); },
                                        key: (group) => group.id,
                                        children: (group) => h('li', { class: 'flex min-w-0' },
                                            GroupCard({ get group() { return group(); }, class: 'flex-1' })
                                        )
                                    })
                                )
                            })
                        ),
                        h('section', {},
                            SectionHeading({ get title() { return locale.t('groups.discover'); } }),
                            Show({
                                get when() { return elsewhereWaiting(); },
                                children: () => h('div', { class: 'grid gap-2 @2xl:grid-cols-2', 'data-reading': true },
                                    h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                                    Skeleton({ avatar: true, class: 'rounded-panel border border-line bg-field p-4' }),
                                    Skeleton({ avatar: true, class: 'rounded-panel border border-line bg-field p-4' })
                                )
                            }),
                            Show({
                                get when() { return elsewhereRefused(); },
                                children: () => ErrorState({
                                    compact: true,
                                    get error() { return groups.failure('elsewhere'); },
                                    onRetry: () => void groups.refresh()
                                })
                            }),
                            Show({
                                get when() { return undiscovered(); },
                                children: () => h('p', { class: 'text-ui-base text-muted' },
                                    () => locale.t('groups.discoverNone')
                                )
                            }),
                            Show({
                                get when() { return discoverable(); },
                                children: () => h('ul',
                                    {
                                        class: 'grid gap-2 @2xl:grid-cols-2 @6xl:grid-cols-3',
                                        'aria-label': () => locale.t('groups.discover')
                                    },
                                    For({
                                        get each() { return groups.elsewhere(); },
                                        key: (group) => group.id,
                                        children: (group) => h('li', { class: 'flex min-w-0' },
                                            GroupCard({ get group() { return group(); }, class: 'flex-1' })
                                        )
                                    })
                                )
                            })
                        )
                    )
                }),
                Show({
                    get when() { return suggesting(); },
                    children: () => Pagination({
                        get total() { return allSuggestions().length; },
                        get size() { return SUGGEST_PAGE; },
                        get page() { return suggestPage(); },
                        get mode() { return paging(); },
                        get label() { return locale.t('friends.tab.suggestions'); },
                        onPage: (page) => pages.turn('page', page)
                    })
                })
            ]
        });
    });
}
