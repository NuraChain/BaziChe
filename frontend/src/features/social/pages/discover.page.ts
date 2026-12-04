import { useHead, useNavigate, onMount, createMemo, h, Show, For, componentScope } from 'azerothjs';

import Page from '../../../shared/ui/page.ts';
import PageHeader from '../../../shared/ui/page-header.ts';
import IconButton from '../../../shared/ui/icon-button.ts';
import GameGrid from '../../games/components/game-grid.component.ts';
import GroupCard from '../../groups/components/group-card.component.ts';
import EmptyState from '../../../shared/ui/empty-state.ts';
import ErrorState from '../../../shared/ui/error-state.ts';
import UserCard from '../components/user-card.component.ts';
import SectionHeading from '../../../shared/ui/section-heading.ts';
import Skeleton from '../../../shared/ui/skeleton.ts';

import { useCatalogue } from '../../games/stores/catalogue.store.ts';
import { useGroups } from '../../groups/stores/groups.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePresence } from '../stores/presence.store.ts';
import { useSocial } from '../stores/social.store.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { openGroupForm } from '../../groups/lib/group-form.ts';
import { leave, useShell } from '../../../shared/stores/shell.store.ts';

export default function DiscoverPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const social = useSocial();
        const presence = usePresence();
        const groups_ = useGroups();
        const catalogue = useCatalogue();
        const { navigate, back, replace } = useNavigate();
        const shell = useShell();
        // Discover is reached from Chats, so closing it goes back there when there is no page to go back to.
        const close = () => leave({ back, replace }, shell.depth(), '/app/chats');

        useHead({ title: () => locale.t('app.nav.discover') });
        onMount(() => {
            social.want('suggestions');
            social.want('people');
            groups_.want();
        });
        const suggestions = createMemo(() => social.suggestions().slice(0, 8));
        const suggestionsRead = createMemo(() => social.reading('suggestions'));
        const suggesting = createMemo(() => suggestionsRead() === 'reading');
        const unsuggested = createMemo(() => suggestionsRead() === 'failed');
        const nobody = createMemo(() => suggestionsRead() === 'read' && suggestions().length === 0);
        const groups = createMemo(() => groups_.elsewhere().slice(0, 12));
        const joinable = createMemo(() => groups().length > 0);
        const groupsRead = createMemo(() => groups_.reading('elsewhere'));
        const seeking = createMemo(() => groupsRead() === 'reading');
        const unsought = createMemo(() => groupsRead() === 'failed');
        const roomless = createMemo(() => groupsRead() === 'read' && !joinable());
        const trending = createMemo(() => [...catalogue.games].sort((a, b) => catalogue.stats(b.id).playersOnline - catalogue.stats(a.id).playersOnline).slice(0, 3));

        return Page({
            get label() { return locale.t('app.nav.discover'); },
            onRefresh: () =>
            {
                presence.refresh();
                catalogue.refresh();
            },
            children: () => [
                PageHeader({
                    get title() { return locale.t('app.nav.discover'); },
                    actions: IconButton({
                        icon: 'close',
                        get label() { return locale.t('common.close'); },
                        variant: 'outline',
                        get onClick() { return close; }
                    }),
                    inline: true
                }),
                h('div', { class: 'flex flex-col gap-8' },
                    h('section', {},
                        SectionHeading({
                            get title() { return locale.t('discover.people'); },
                            get more() { return locale.t('common.seeAll'); },
                            to: '/app/chats'
                        }),
                        Show({
                            get when() { return suggesting(); },
                            children: () => h('div',
                                {
                                    class: 'grid grid-cols-2 gap-3 @lg:grid-cols-3 @3xl:grid-cols-4',
                                    'data-reading': true
                                },
                                h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                                Skeleton({
                                    get lines() { return 3; },
                                    class: 'rounded-panel border border-line bg-field p-4'
                                }),
                                Skeleton({
                                    get lines() { return 3; },
                                    class: 'rounded-panel border border-line bg-field p-4'
                                })
                            )
                        }),
                        Show({
                            get when() { return unsuggested(); },
                            children: () => ErrorState({
                                get error() { return social.failure('suggestions'); },
                                onRetry: () => void social.refresh(),
                                class: 'rounded-panel border border-dashed border-line py-8'
                            })
                        }),
                        Show({
                            get when() { return nobody(); },
                            children: () => EmptyState({
                                icon: 'discover',
                                get title() { return locale.t('friends.empty.suggestions'); },
                                class: 'rounded-panel border border-dashed border-line py-8'
                            })
                        }),
                        h('ul',
                            {
                                class: 'grid grid-cols-2 gap-3 @lg:grid-cols-3 @3xl:grid-cols-4 @5xl:grid-cols-5 @7xl:grid-cols-6',
                                'aria-label': () => locale.t('discover.people')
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
                    ),
                    h('section', {},
                        SectionHeading({
                            get title() { return locale.t('discover.rooms'); },
                            get more() { return locale.t('common.seeAll'); },
                            to: '/app/chats?tab=groups'
                        }),
                        Show({
                            get when() { return seeking(); },
                            children: () => h('div', { class: 'grid gap-2 @2xl:grid-cols-2', 'data-reading': true },
                                h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                                Skeleton({ avatar: true, class: 'rounded-panel border border-line bg-field p-4' }),
                                Skeleton({ avatar: true, class: 'rounded-panel border border-line bg-field p-4' })
                            )
                        }),
                        Show({
                            get when() { return unsought(); },
                            children: () => ErrorState({
                                get error() { return groups_.failure('elsewhere'); },
                                onRetry: () => void groups_.refresh(),
                                class: 'rounded-panel border border-dashed border-line py-8'
                            })
                        }),
                        Show({
                            get when() { return roomless(); },
                            children: () => EmptyState({
                                icon: 'people',
                                get title() { return locale.t('discover.roomsEmpty'); },
                                get lead() { return locale.t('discover.roomsEmptyLead'); },
                                get action() { return locale.t('groups.create'); },
                                onAction: () => openGroupForm(navigate),
                                class: 'rounded-panel border border-dashed border-line py-8'
                            })
                        }),
                        Show({
                            get when() { return joinable(); },
                            children: () => h('ul',
                                {
                                    class: 'grid gap-2 @2xl:grid-cols-2 @6xl:grid-cols-3',
                                    'aria-label': () => locale.t('discover.rooms')
                                },
                                For({
                                    get each() { return groups(); },
                                    key: (group) => group.id,
                                    children: (group) => h('li', { class: 'flex min-w-0' },
                                        GroupCard({ get group() { return group(); }, class: 'flex-1' })
                                    )
                                })
                            )
                        })
                    ),
                    h('section', {},
                        SectionHeading({
                            get title() { return locale.t('discover.trending'); },
                            get more() { return locale.t('common.seeAll'); },
                            to: '/app/games'
                        }),
                        GameGrid({
                            get games() { return trending(); },
                            compact: true,
                            get label() { return locale.t('discover.trending'); }
                        })
                    )
                )
            ]
        });
    });
}
