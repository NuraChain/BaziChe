import { onMount, createMemo, h, Show, For, componentScope } from 'azerothjs';

import { attempt } from '../../../shared/lib/attempt.ts';
import { whyGroup } from '../lib/group-refusal.ts';
import { useGroupAdmin, type GroupWaiting } from '../stores/group-admin.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Button from '../../../shared/ui/button.component.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import FriendRow from '../../social/components/friend-row.component.ts';

/**
 * Who waits to be let into a group, the longest waiting first, each let in or turned away at a press:
 * the row leaves at once, the toast says so once the server has, and a refusal brings it back.
 */
export default function GroupRequests()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const admin = useGroupAdmin();
        onMount(() => {
            admin.want('requests');
        });
        const waiting = createMemo(() => admin.requests());
        const reading = createMemo(() => admin.requestsReading() === 'reading' && waiting().length === 0);
        const failed = createMemo(() => admin.requestsReading() === 'failed' && waiting().length === 0);
        const none = createMemo(() => admin.requestsReading() === 'read' && waiting().length === 0);
        const answer = (one: GroupWaiting, approve: boolean) =>
        {
            const name = one.person.displayName;
            void attempt(admin.answer(one.person.handle, approve), locale.t(approve ? 'groups.approvedToast' : 'groups.declinedToast', { name }), whyGroup);
        };

        const facts = (one: GroupWaiting) =>
        {
            const asked = locale.t('groups.askedWhen', { when: locale.relative(Date.parse(one.at), { style: 'short' }) });
            return one.byLink ? `${ asked } · ${ locale.t('groups.viaLink') }` : asked;
        };

        return h('section', { class: '@container flex flex-col gap-3', 'aria-label': () => locale.t('groups.tab.requests') },
            Show({
                get when() { return reading(); },
                children: () => h('div', { class: 'flex flex-col gap-2', 'data-reading': true },
                    h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                    Skeleton({ class: 'h-16 w-full rounded-tile' })
                )
            }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({
                    compact: true,
                    get error() { return admin.requestsFailure(); },
                    get title() { return locale.t('state.errorTitle'); },
                    get lead() { return locale.t('state.errorLead'); },
                    onRetry: () => void admin.refresh()
                })
            }),
            Show({
                get when() { return none(); },
                children: () => EmptyState({
                    icon: 'friend-check',
                    get title() { return locale.t('groups.requestsEmpty'); },
                    class: 'py-8'
                })
            }),
            h('ul',
                {
                    class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-2 empty:hidden',
                    'aria-label': () => locale.t('groups.tab.requests')
                },
                For({
                    get each() { return waiting(); },
                    key: (one) => one.person.handle,
                    children: (one) => h('li', { class: 'flex flex-col pb-2.5 @md:flex-row @md:items-center @md:pb-0' },
                        FriendRow({
                            get person() { return one().person; },
                            get subtitle() { return facts(one()); },
                            actionsApart: true,
                            class: 'min-w-0 @md:flex-1'
                        }),
                        h('span', { class: 'flex items-center gap-1.5 ps-15 @md:ps-0 @md:pe-2' },
                            Button({
                                variant: 'primary',
                                size: 'sm',
                                onClick: () => answer(one(), true),
                                children: () => locale.t('groups.approve')
                            }),
                            Button({
                                variant: 'ghost',
                                size: 'sm',
                                onClick: () => answer(one(), false),
                                children: () => locale.t('groups.decline')
                            })
                        )
                    )
                })
            )
        );
    });
}
