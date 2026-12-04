import { createMemo, onMount, Show, h, For, componentScope } from 'azerothjs';

import GroupCard from './group-card.component.ts';
import ErrorState from '../../../shared/ui/error-state.ts';
import SectionHeading from '../../../shared/ui/section-heading.ts';
import Skeleton from '../../../shared/ui/skeleton.ts';
import { useGroups } from '../stores/groups.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

/** Groups the reader is not in and could join, under their group chats in the Groups tab of Chats. */
export default function GroupsToJoin(props: { class?: string } = {})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const groups = useGroups();
        const read = createMemo(() => groups.reading('elsewhere'));
        const some = createMemo(() => groups.elsewhere().length > 0);

        onMount(() => groups.want());

        return h('section', { class: () => props.class, 'aria-labelledby': 'chats-groups-to-join' },
            SectionHeading({ get title() { return locale.t('groups.discover'); }, id: 'chats-groups-to-join' }),
            Show({
                get when() { return read() === 'reading'; },
                children: () => h('div', { class: 'grid gap-2 @2xl:grid-cols-2', 'data-reading': true },
                    h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                    Skeleton({ avatar: true, class: 'rounded-panel border border-line bg-field p-4' }),
                    Skeleton({ avatar: true, class: 'rounded-panel border border-line bg-field p-4' })
                )
            }),
            Show({
                get when() { return read() === 'failed'; },
                children: () => ErrorState({ compact: true, get error() { return groups.failure('elsewhere'); }, onRetry: () => void groups.refresh() })
            }),
            Show({
                get when() { return read() === 'read' && !some(); },
                children: () => h('p', { class: 'text-ui-base text-muted' }, () => locale.t('groups.discoverNone'))
            }),
            Show({
                get when() { return some(); },
                children: () => h('ul', { class: 'grid gap-2 @2xl:grid-cols-2', 'aria-label': () => locale.t('groups.discover') },
                    For({
                        get each() { return groups.elsewhere(); },
                        key: (group) => group.id,
                        children: (group) => h('li', { class: 'flex min-w-0' },
                            GroupCard({ get group() { return group(); }, class: 'flex-1' })
                        )
                    })
                )
            })
        );
    });
}
