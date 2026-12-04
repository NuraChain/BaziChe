import { useNavigate, createMemo, createSignal, Show, h, For, componentScope } from 'azerothjs';

import FriendRow from './friend-row.component.ts';
import Button from '../../../shared/ui/button.ts';
import EmptyState from '../../../shared/ui/empty-state.ts';
import ErrorState from '../../../shared/ui/error-state.ts';
import IconButton from '../../../shared/ui/icon-button.ts';
import Pagination from '../../../shared/ui/pagination.ts';
import SearchInput from '../../../shared/ui/search-input.ts';
import Segmented from '../../../shared/ui/segmented.ts';
import Skeleton from '../../../shared/ui/skeleton.ts';
import type { Person } from '../../../shared/data/person.ts';
import { usePeople } from '../stores/people.store.ts';
import { useChat } from '../../chat/stores/chat.store.ts';
import { useConnection } from '../../../shared/api/connection.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePresence } from '../stores/presence.store.ts';
import { useDevice } from '../../../shared/stores/device.store.ts';
import { useSocial } from '../stores/social.store.ts';
import { playWith } from '../../games/lib/play-with.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { whyMessage } from '../../chat/lib/message-refusal.ts';
import { pagingFor, visible } from '../../../shared/lib/pagination.ts';
import { SEARCH_FIELD, keyboardTo } from '../../../shared/lib/way-back.ts';
import { namesOf, narrowed, SEARCH_FROM } from '../../../shared/lib/search.service.ts';

const LIST_PAGE = 12;

/**
 * The reader's friends, everyone or only those online, as the Contacts tab of Chats: a friend is
 * someone to write to or play with, so they are listed where the conversations are.
 */
export default function Contacts(props: { pane?: boolean } = {})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const social = useSocial();
        const presence = usePresence();
        const device = useDevice();
        const chat = useChat();
        const people = usePeople();
        const connection = useConnection();
        const { navigate } = useNavigate();

        const [only, setOnly] = createSignal<'all' | 'online'>('all');
        const [query, setQuery] = createSignal('');
        const [page, setPage] = createSignal(1);
        const paging = createMemo(() => pagingFor(device.posture() === 'phone'));
        const friends = createMemo(() => social.friends()
            .map((id) => people.byHandle(id))
            .filter((person): person is Person => person !== null));
        const online = createMemo(() => friends().filter((person) => presence.isOnline(person.id)));
        const pool = createMemo(() => only() === 'online' ? online() : friends());
        const graph = createMemo(() => social.reading('graph'));
        const read = createMemo(() => graph() === 'read');
        const cut = createMemo(() => connection.state() === 'unreached' || connection.state() === 'offline');
        const heard = createMemo(() => only() !== 'online' || friends().length === 0 || presence.ready());
        const asking = createMemo(() => graph() === 'reading' || (read() && !heard() && !cut()));
        const unseen = createMemo(() => read() && !heard() && cut());
        const shown = createMemo(() => read() && heard());
        const found = createMemo(() => narrowed(pool(), query(), namesOf));
        const listed = createMemo(() => visible(found(), LIST_PAGE, page(), paging()));
        const searchable = createMemo(() => shown() && friends().length > SEARCH_FROM);
        const unmatched = createMemo(() => shown() && pool().length > 0 && found().length === 0);
        const listing = createMemo(() => shown() && (pool().length === 0 || found().length > 0));
        let searchBox: HTMLElement | null = null;

        const search = (value: string) =>
        {
            setQuery.set(value);
            setPage.set(1);
        };
        const message = (person: Person) =>
        {
            void attempt(chat.openDirect(person.id).then((id) => navigate(`/app/chats/${ id }`)), undefined, whyMessage);
        };

        return h('div', { class: () => props.pane === true ? 'flex flex-col gap-3 px-2 pb-3' : 'flex flex-col gap-3' },
            Segmented({
                get items()
                {
                    return [
                        { id: 'all', label: `${ locale.t('friends.tab.all') } · ${ locale.n(friends().length) }` },
                        { id: 'online', label: `${ locale.t('friends.tab.online') } · ${ locale.n(online().length) }` }
                    ];
                },
                get value() { return only(); },
                get label() { return locale.t('chats.tab.contacts'); },
                onChange: (id) =>
                {
                    setOnly.set(id === 'online' ? 'online' : 'all');
                    search('');
                }
            }),
            Show({
                get when() { return asking(); },
                children: () => h('div', { class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-3', 'data-reading': true },
                    h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                    Skeleton({ avatar: true, class: 'py-3' }),
                    Skeleton({ avatar: true, class: 'py-3' }),
                    Skeleton({ avatar: true, class: 'py-3' })
                )
            }),
            Show({
                get when() { return graph() === 'failed'; },
                children: () => ErrorState({ get error() { return social.failure('graph'); }, onRetry: () => void social.refresh(), class: 'py-10' })
            }),
            Show({
                get when() { return unseen(); },
                children: () => EmptyState({ icon: 'people', get title() { return locale.t('shell.friends.unknown'); }, class: 'py-10' })
            }),
            Show({
                get when() { return searchable(); },
                children: () => h('div', { ref: (element: HTMLDivElement) => searchBox = element },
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
                    onAction: () =>
                    {
                        keyboardTo(searchBox, SEARCH_FIELD);
                        search('');
                    },
                    class: 'py-10'
                })
            }),
            Show({
                get when() { return listing(); },
                children: () => Show({
                    get when() { return pool().length > 0; },
                    fallback: () => EmptyState({
                        icon: 'people',
                        get title() { return locale.t(only() === 'online' ? 'friends.empty.online' : 'friends.empty.all'); },
                        get lead() { return locale.t(only() === 'online' ? 'friends.empty.onlineLead' : 'friends.empty.allLead'); },
                        get action() { return locale.t('friends.discover'); },
                        to: '/app/discover',
                        class: 'py-10'
                    }),
                    children: () => h('ul',
                        {
                            class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-2',
                            'aria-label': () => locale.t('chats.tab.contacts')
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
                                                onClick: () => playWith(person().id, true),
                                                children: () => locale.t('person.play')
                                            }),
                                            IconButton({
                                                icon: 'chats',
                                                get label() { return locale.t('person.message'); },
                                                variant: 'ghost',
                                                size: 'sm',
                                                onClick: () => message(person())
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
                get when() { return shown(); },
                children: () => Pagination({
                    get total() { return found().length; },
                    get size() { return LIST_PAGE; },
                    get page() { return page(); },
                    get mode() { return paging(); },
                    get label() { return locale.t('chats.tab.contacts'); },
                    onPage: (next) => setPage.set(next)
                })
            })
        );
    });
}
