import { createResource, createSignal, createMemo, h, Show, For, componentScope } from 'azerothjs';

import type { GroupSummary } from '../../../shared/api/api.ts';
import type { Person } from '../../../shared/data/person.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { readingOf } from '../../../shared/lib/reading.ts';
import { useGroups } from '../stores/groups.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import { usePresence } from '../../social/stores/presence.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import SearchInput from '../../../shared/ui/search-input.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';
import { namesOf, narrowed, SEARCH_FROM } from '../../../shared/lib/search.service.ts';

/**
 * Who can be brought into a group: the people this account has added who are not in it and not
 * kept out of it, as the server answers them, so no list of every member is needed to leave them out.
 *
 * Friends only, and not because the server insists - it gates on `mayMessage`, which a stranger
 * with open settings would pass. It is a product decision: a group is somebody's room, and being
 * put in one by a person you have never spoken to is the kind of thing that needs an invitation
 * rather than an addition. The server's rule is the floor; this is the door.
 */
export default function GroupAdd(props: OverlayProps & { group: GroupSummary })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const groups = useGroups();
        const presence = usePresence();
        const toasts = useToasts();
        const [pending, setPending] = createSignal('');
        const [query, setQuery] = createSignal('');
        const offer = createResource(() => props.group.id, (slug) => groups.addable(slug), { name: 'groups.addable' });
        const everyone = createMemo(() => [...(offer.data() ?? [])]
            .sort((a, b) => (presence.isOnline(a.id) ? 0 : 1) - (presence.isOnline(b.id) ? 0 : 1)));
        const candidates = createMemo(() => narrowed(everyone(), query(), namesOf));
        const reading = createMemo(() => readingOf(offer));
        const offerReading = createMemo(() => reading() === 'reading');
        const offerFailed = createMemo(() => reading() === 'failed');
        const searchable = createMemo(() => reading() === 'read' && everyone().length > SEARCH_FROM);
        const offered = createMemo(() => candidates().length > 0);
        const quiet = createMemo(() => reading() === 'read' && !offered());
        const add = async (person: Person) =>
        {
            if (pending() !== '')
            {
                return;
            }
            setPending.set(person.id);
            try
            {
                await groups.add(props.group.id, person.id);
                toasts.show({ kind: 'success', text: locale.t('groups.added', { name: person.displayName }) });
                props.close(person.id);
            }
            catch (error)
            {
                toasts.show({ kind: 'warning', text: locale.t(whyFailed(error)) });
            }
            finally
            {
                setPending.set('');
            }
        };

        return h('div', { class: 'flex flex-col gap-4 p-5' },
            h('div', {},
                h('h2', { class: 'title text-ui-xl text-text' },
                    () => locale.t('groups.addTitle', { name: props.group.name })
                ),
                h('p', { class: 'mt-2 text-ui-base text-muted' }, () => locale.t('groups.addLead'))
            ),
            Show({
                get when() { return searchable(); },
                children: () => SearchInput({
                    get value() { return query(); },
                    onInput: (value) => setQuery.set(value),
                    get placeholder() { return locale.t('create.search'); },
                    get label() { return locale.t('create.search'); }
                })
            }),
            Show({
                get when() { return offerReading(); },
                children: () => h('div', { class: 'flex flex-col', 'data-reading': true },
                    h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                    Skeleton({ avatar: true, get lines() { return 2; }, class: 'py-2' }),
                    Skeleton({ avatar: true, get lines() { return 2; }, class: 'py-2' })
                )
            }),
            Show({
                get when() { return offerFailed(); },
                children: () => ErrorState({ compact: true, get error() { return offer.error(); }, onRetry: () => void offer.refetch() })
            }),
            Show({
                get when() { return quiet(); },
                children: () => EmptyState({
                    icon: 'people',
                    get title()
                    {
                        return everyone().length > 0
                            ? locale.t('search.empty', { query: query().trim() })
                            : locale.t('groups.addNone');
                    },
                    class: 'py-8'
                })
            }),
            Show({
                get when() { return offered(); },
                children: () => h('ul', { class: 'flex flex-col gap-1', 'aria-label': () => locale.t('groups.add') },
                    For({
                        get each() { return candidates(); },
                        key: (person) => person.id,
                        children: (person) => h('li', {},
                            h('button',
                                {
                                    type: 'button',
                                    class: 'flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-tile px-2 py-2 text-start transition-colors hover:bg-raised/60',
                                    disabled: () => pending() !== '',
                                    onClick: () => void add(person())
                                },
                                Avatar({
                                    get person() { return person(); },
                                    size: 'md',
                                    get presence() { return presence.dot(person().id); }
                                }),
                                h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                                    h('span', { class: 'truncate text-ui-base font-semibold text-text', dir: 'auto' },
                                        () => person().displayName
                                    ),
                                    h('span', { class: 'truncate text-ui-xs text-muted', dir: 'ltr' },
                                        '@',
                                        () => person().handle
                                    )
                                ),
                                Icon({ name: 'friend-add', get size() { return 16; }, class: 'shrink-0 text-accent' })
                            )
                        )
                    })
                )
            })
        );
    });
}
