import type { GameId } from '../../../shared/data/games.ts';
import { useHead, useNavigate, createMemo, onMount, h, Show, For, componentScope } from 'azerothjs';

import Page from '../../../shared/ui/page.component.ts';
import { gameNameOf, groupNameOf, titleOf } from '../../chat/components/chat-title.ts';
import GameIcon from '../../games/components/game-icon.component.ts';
import FriendRow from '../components/friend-row.component.ts';
import GroupCard from '../../groups/components/group-card.component.ts';
import FilterBar from '../../../shared/ui/filter-bar.component.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import Pagination from '../../../shared/ui/pagination.component.ts';
import SearchInput from '../../../shared/ui/search-input.component.ts';
import SectionHeading from '../../../shared/ui/section-heading.component.ts';
import type { Conversation } from '../../chat/data/chat.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { usePeople } from '../stores/people.store.ts';
import { useChat } from '../../chat/stores/chat.store.ts';
import { useGroups } from '../../groups/stores/groups.store.ts';
import { useCatalogue } from '../../games/stores/catalogue.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useSearch, SEARCH_SCOPES, type SearchScope } from '../stores/search.store.ts';
import { useSocial } from '../stores/social.store.ts';
import Panel from '../../../shared/ui/panel.component.ts';
import { pagingFor, visible } from '../../../shared/lib/pagination.ts';
import { useAddress, usePageParams } from '../../../shared/lib/page-param.ts';
import { FIRST_CHIP, keyboardTo } from '../../../shared/lib/way-back.ts';
import { useDevice } from '../../../shared/stores/device.store.ts';

const PEOPLE_PAGE = 8;
const MESSAGE_PAGE = 10;

const NOWHERE: Conversation = {
    id: '',
    kind: 'direct',
    expireAfter: null,
    participants: [],
    groupId: null,
    tableId: null,
    game: null,
    title: null,
    pinned: false,
    lastReadAt: 0,
    quiet: false
};

export default function SearchPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const catalogue = useCatalogue();

        const gameName = (game: GameId) => locale.t(catalogue.byId(game).nameKey);
        const search = useSearch();
        const chat = useChat();
        const groups = useGroups();

        const whereOf = (conversationId: string) => chat.conversation(conversationId) ?? NOWHERE;
        const social = useSocial();
        const people = usePeople();
        const device = useDevice();
        const paging = createMemo(() => pagingFor(device.posture() === 'phone'));
        const { navigate } = useNavigate();

        const address = useAddress();
        onMount(() => {
            social.want('people');
            groups.want();
            search.setScope(SEARCH_SCOPES.find((one) => one === address.text('scope')) ?? 'all');
            search.setQuery(address.text('q'));
        });
        useHead({ title: () => locale.t('app.nav.search') });

        const pages = usePageParams(['people', 'messages']);
        const peoplePage = createMemo(() => pages.page('people'));
        const messagePage = createMemo(() => pages.page('messages'));
        const results = createMemo(() => search.results());
        const query = createMemo(() => search.query());
        const recents = createMemo(() => search.recents());
        const asking = createMemo(() => query().trim() !== '');
        const remembered = createMemo(() => recents().length > 0);
        const found = createMemo(() => results().total > 0);
        const foundPeople = createMemo(() => results().people.length > 0);
        const foundGames = createMemo(() => results().games.length > 0);
        const foundGroups = createMemo(() => results().groups.length > 0);
        const foundMessages = createMemo(() => results().messages.length > 0);
        const hidden = createMemo(() => results().locked > 0);
        const everybody = createMemo(() => search.everybody());
        const looking = createMemo(() => search.searching());
        const unanswered = createMemo(() => search.failed());
        const unread = createMemo(() => search.reading());
        const gathering = createMemo(() => unread() && !looking());
        const partial = createMemo(() => search.partial());
        const peopled = createMemo(() => search.scope() === 'all' || search.scope() === 'people');
        const further = createMemo(() => asking() && peopled() && !everybody());
        const settled = createMemo(() => !looking() && !unanswered() && !unread() && !partial());
        const widen = () =>
        {
            search.setScope('people');
            pages.reset({ scope: 'people' });
        };
        const scoped = createMemo(() => search.scope() !== 'all');
        let scopes: HTMLElement | null = null;

        const everywhere = () =>
        {
            keyboardTo(scopes, FIRST_CHIP);
            search.setScope('all');
            pages.reset({ scope: '' });
        };

        const run = (term: string) =>
        {
            search.setQuery(term);
            search.remember(term);
            pages.reset({ q: term.trim() });
        };

        return Page({
            get label() { return locale.t('app.nav.search'); },
            children: () => [
                h('header', { class: 'pb-4' },
                    h('h1', { class: 'sr-only' }, () => locale.t('app.nav.search')),
                    SearchInput({
                        get value() { return query(); },
                        onInput: (value) =>
                        {
                            search.setQuery(value);
                            pages.reset({ q: value.trim() });
                        },
                        get placeholder() { return locale.t('search.placeholder'); },
                        get label() { return locale.t('app.nav.search'); },
                        autofocus: true,
                        onEnter: () => search.remember(query())
                    })
                ),
                h('div', { class: 'mb-5', ref: (element: HTMLDivElement) => scopes = element },
                    FilterBar({
                        get label() { return locale.t('search.scope.all'); },
                        get value() { return search.scope(); },
                        onChange: (id) =>
                        {
                            search.setScope(id as SearchScope);
                            pages.reset({ scope: id === 'all' ? '' : id });
                        },
                        get items()
                        {
                            return SEARCH_SCOPES.map((scope) => ({ id: scope, label: locale.t(`search.scope.${ scope }`) }));
                        }
                    })
                ),
                Show({
                    get when() { return asking(); },
                    fallback: () => h('div', { class: 'flex flex-col gap-6' },
                        Show({
                            get when() { return remembered(); },
                            children: () => h('section', {},
                                SectionHeading({ get title() { return locale.t('search.recent'); } }),
                                h('ul',
                                    {
                                        class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-2',
                                        'aria-label': () => locale.t('search.recent')
                                    },
                                    For({
                                        get each() { return recents(); },
                                        key: (term) => term,
                                        children: (term) => h('li',
                                            { class: 'flex items-center gap-2 rounded-tile px-2 hover:bg-raised/60' },
                                            h('button',
                                                {
                                                    type: 'button',
                                                    class: 'flex min-h-11 flex-1 cursor-pointer items-center gap-3 text-start text-ui-base text-text',
                                                    onClick: () => run(term())
                                                },
                                                Icon({ name: 'history', get size() { return 16; }, class: 'text-faint' }),
                                                h('span', { class: 'truncate' }, () => term())
                                            ),
                                            IconButton({
                                                icon: 'close',
                                                get label() { return locale.t('search.clear'); },
                                                variant: 'ghost',
                                                size: 'sm',
                                                onClick: () => search.forget(term())
                                            })
                                        )
                                    })
                                )
                            )
                        }),
                        EmptyState({
                            icon: 'search',
                            get title() { return locale.t('search.start'); },
                            get lead() { return locale.t('search.startLead'); },
                            class: 'py-8'
                        }),
                        h('p', { class: 'flex items-start gap-2 px-1 text-ui-xs text-faint' },
                            Icon({ name: 'lock', get size() { return 13; }, class: 'mt-0.5 shrink-0' }),
                            h('span', {}, () => locale.t('search.thisDevice'))
                        )
                    ),
                    children: () => h('div', { class: 'flex flex-col gap-5' },
                        Show({
                            get when() { return everybody(); },
                            children: () => h('p', { class: 'flex items-start gap-2 px-1 text-ui-xs text-faint' },
                                Icon({ name: 'people', get size() { return 13; }, class: 'mt-0.5 shrink-0' }),
                                h('span', {}, () => locale.t('search.peopleElsewhere'))
                            )
                        }),
                        Show({
                            get when() { return looking(); },
                            children: () => h('p', { class: 'px-1 text-ui-sm text-muted', role: 'status' },
                                () => locale.t('search.searching')
                            )
                        }),
                        Show({
                            get when() { return gathering(); },
                            children: () => h('p', { class: 'px-1 text-ui-sm text-muted', role: 'status', 'data-reading': true },
                                () => locale.t('search.reading')
                            )
                        }),
                        Show({
                            get when() { return partial(); },
                            children: () => h('div',
                                {
                                    class: 'flex flex-wrap items-center gap-3 rounded-tile border border-line bg-field px-3 py-2 text-ui-sm text-muted',
                                    role: 'status',
                                    'data-partial': true
                                },
                                Icon({ name: 'alert', get size() { return 15; }, class: 'shrink-0 text-gold' }),
                                h('span', { class: 'min-w-0 flex-1' }, () => locale.t('search.partial')),
                                Button({
                                    variant: 'outline',
                                    size: 'sm',
                                    onClick: () => search.again(),
                                    children: () => locale.t('common.retry')
                                })
                            )
                        }),
                        Show({
                            get when() { return unanswered(); },
                            children: () => h('div',
                                {
                                    class: 'flex flex-wrap items-center gap-3 rounded-tile border border-line bg-field px-3 py-2 text-ui-sm text-muted',
                                    role: 'status'
                                },
                                Icon({ name: 'alert', get size() { return 15; }, class: 'shrink-0 text-gold' }),
                                h('span', { class: 'min-w-0 flex-1' }, () => locale.t('search.peopleFailed')),
                                Button({
                                    variant: 'outline',
                                    size: 'sm',
                                    onClick: () => search.retry(),
                                    children: () => locale.t('common.retry')
                                })
                            )
                        }),
                        Show({
                            get when() { return found(); },
                            fallback: () => Show({
                                get when() { return settled(); },
                                children: () => Show({
                                    get when() { return scoped(); },
                                    fallback: () => EmptyState({
                                        icon: 'search',
                                        get title() { return locale.t('search.empty', { query: query() }); },
                                        get lead() { return locale.t('search.emptyLead'); },
                                        class: 'py-10'
                                    }),
                                    children: () => EmptyState({
                                        icon: 'search',
                                        get title() { return locale.t('search.empty', { query: query() }); },
                                        get lead() { return locale.t('search.emptyLead'); },
                                        get action() { return locale.t('search.everywhere'); },
                                        wayBack: true,
                                        get onAction() { return everywhere; },
                                        class: 'py-10'
                                    })
                                })
                            }),
                            children: () => h('div', { class: 'flex flex-col gap-7' },
                                h('p', { class: 'text-ui-sm text-faint' },
                                    () => locale.plural('search.results', results().total)
                                ),
                                Show({
                                    get when() { return foundPeople(); },
                                    children: () => h('section', {},
                                        SectionHeading({ get title() { return locale.t('search.scope.people'); } }),
                                        h('ul',
                                            {
                                                class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-2',
                                                'aria-label': () => locale.t('search.scope.people')
                                            },
                                            For({
                                                get each()
                                                {
                                                    return visible(
                                                        results().people,
                                                        PEOPLE_PAGE,
                                                        peoplePage(),
                                                        paging()
                                                    );
                                                },
                                                key: (person) => person.id,
                                                children: (person) => h('li', {},
                                                    FriendRow({
                                                        get person() { return person(); },
                                                        get subtitle() { return `@${ person().handle }`; }
                                                    })
                                                )
                                            })
                                        ),
                                        Pagination({
                                            get total() { return results().people.length; },
                                            get size() { return PEOPLE_PAGE; },
                                            get page() { return peoplePage(); },
                                            get mode() { return paging(); },
                                            get label() { return locale.t('search.scope.people'); },
                                            onPage: (page) => pages.turn('people', page)
                                        })
                                    )
                                }),
                                Show({
                                    get when() { return foundGames(); },
                                    children: () => h('section', {},
                                        SectionHeading({ get title() { return locale.t('search.scope.games'); } }),
                                        h('ul',
                                            {
                                                class: 'flex flex-col gap-2',
                                                'aria-label': () => locale.t('search.scope.games')
                                            },
                                            For({
                                                get each() { return results().games; },
                                                key: (game) => game.id,
                                                children: (game) => h('li', {},
                                                    Panel({
                                                        get to() { return `/app/games/${ game().slug }`; },
                                                        pad: 'sm',
                                                        class: 'flex items-center gap-3',
                                                        children: () => [
                                                            h('span',
                                                                {
                                                                    class: 'flex h-14 w-14 shrink-0 items-center justify-center rounded-tile border border-line bg-raised/60'
                                                                },
                                                                GameIcon({
                                                                    get game() { return game().id; },
                                                                    class: 'h-12 w-12'
                                                                })
                                                            ),
                                                            h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                                                                h('span',
                                                                    {
                                                                        class: 'truncate text-ui-md font-semibold text-text'
                                                                    },
                                                                    () => locale.t(game().nameKey)
                                                                ),
                                                                h('span', { class: 'truncate text-ui-xs text-muted' },
                                                                    () => locale.t(game().blurbKey)
                                                                )
                                                            ),
                                                            Icon({
                                                                name: 'chevron-right',
                                                                get size() { return 16; },
                                                                class: 'icon-flip shrink-0 text-faint'
                                                            })
                                                        ]
                                                    })
                                                )
                                            })
                                        )
                                    )
                                }),
                                Show({
                                    get when() { return foundGroups(); },
                                    children: () => h('section', {},
                                        SectionHeading({ get title() { return locale.t('search.scope.groups'); } }),
                                        h('ul',
                                            {
                                                class: 'grid gap-2 @2xl:grid-cols-2 @6xl:grid-cols-3',
                                                'aria-label': () => locale.t('search.scope.groups')
                                            },
                                            For({
                                                get each() { return results().groups; },
                                                key: (group) => group.id,
                                                children: (group) => h('li', { class: 'flex min-w-0' },
                                                    GroupCard({ get group() { return group(); }, class: 'flex-1' })
                                                )
                                            })
                                        )
                                    )
                                }),
                                Show({
                                    get when() { return hidden(); },
                                    children: () => h('p',
                                        {
                                            class: 'flex items-start gap-2 rounded-tile border border-line bg-field px-3 py-2 text-ui-sm text-muted'
                                        },
                                        Icon({ name: 'lock', get size() { return 15; }, class: 'mt-0.5 shrink-0' }),
                                        h('span', {},
                                            () => locale.t('search.locked', { count: String(results().locked) })
                                        )
                                    )
                                }),
                                Show({
                                    get when() { return foundMessages(); },
                                    children: () => h('section', {},
                                        SectionHeading({ get title() { return locale.t('search.scope.chats'); } }),
                                        h('ul',
                                            {
                                                class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-2',
                                                'aria-label': () => locale.t('search.scope.chats')
                                            },
                                            For({
                                                get each()
                                                {
                                                    return visible(
                                                        results().messages,
                                                        MESSAGE_PAGE,
                                                        messagePage(),
                                                        paging()
                                                    );
                                                },
                                                key: (message) => message.id,
                                                children: (message) => h('li', {},
                                                    h('button',
                                                        {
                                                            type: 'button',
                                                            class: 'flex w-full cursor-pointer flex-col gap-0.5 rounded-tile px-3 py-2 text-start transition-colors hover:bg-raised/60',
                                                            onClick: () => navigate(
                                                                `/app/chats/${ message().conversationId }`
                                                            )
                                                        },
                                                        h('span', { class: 'truncate text-ui-base text-text' },
                                                            () => locale.text(message().text)
                                                        ),
                                                        h('span', { class: 'truncate text-ui-xs text-faint' },
                                                            () =>
                                                            {
                                                                const messageNow = message();
                                                                return locale.t(
                                                                    'search.in',
                                                                    {
                                                                        where: locale.text(
                                                                            titleOf(
                                                                                whereOf(messageNow.conversationId),
                                                                                chat.me(),
                                                                                people.byHandle,
                                                                                {
                                                                                    group: groupNameOf(
                                                                                        whereOf(
                                                                                            messageNow.conversationId
                                                                                        ),
                                                                                        groups.byId
                                                                                    ),
                                                                                    game: gameNameOf(
                                                                                        whereOf(
                                                                                            messageNow.conversationId
                                                                                        ),
                                                                                        gameName
                                                                                    )
                                                                                }
                                                                            )
                                                                        )
                                                                    }
                                                                );
                                                            },
                                                            h('span',
                                                                {
                                                                    class: 'mx-1.5 inline-block h-1 w-1 rounded-full bg-faint align-middle',
                                                                    'aria-hidden': 'true'
                                                                }
                                                            ),
                                                            () => locale.relative(message().at)
                                                        )
                                                    )
                                                )
                                            })
                                        ),
                                        Pagination({
                                            get total() { return results().messages.length; },
                                            get size() { return MESSAGE_PAGE; },
                                            get page() { return messagePage(); },
                                            get mode() { return paging(); },
                                            get label() { return locale.t('search.scope.chats'); },
                                            onPage: (page) => pages.turn('messages', page)
                                        })
                                    )
                                })
                            )
                        }),
                        Show({
                            get when() { return further(); },
                            children: () => Button({
                                variant: 'outline',
                                size: 'md',
                                leading: 'people',
                                class: 'self-start',
                                get onClick() { return widen; },
                                children: () => locale.t('search.everybody', { query: query() })
                            })
                        })
                    )
                })
            ]
        });
    });
}
