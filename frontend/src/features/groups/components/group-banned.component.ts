import { onMount, createMemo, h, Show, For, componentScope } from 'azerothjs';

import { attempt } from '../../../shared/lib/attempt.ts';
import { whyGroup } from '../lib/group-refusal.ts';
import { useGroupAdmin, type GroupKept } from '../stores/group-admin.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Button from '../../../shared/ui/button.component.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import FriendRow from '../../social/components/friend-row.component.ts';

/**
 * Who is kept out of a group, newest first, each let back at a press: the row leaves at once and comes
 * back with the refusal's words if the server says no. Being let back is not being let in.
 */
export default function GroupBanned()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const admin = useGroupAdmin();
        onMount(() => {
            admin.want('banned');
        });
        const kept = createMemo(() => admin.banned());
        const reading = createMemo(() => admin.bannedReading() === 'reading' && kept().length === 0);
        const failed = createMemo(() => admin.bannedReading() === 'failed' && kept().length === 0);
        const none = createMemo(() => admin.bannedReading() === 'read' && kept().length === 0);
        const unban = (one: GroupKept) =>
            void attempt(admin.unban(one.person.handle), locale.t('groups.unbannedToast', { name: one.person.displayName }), whyGroup);

        return h('section', { class: 'flex flex-col gap-3', 'aria-label': () => locale.t('groups.tab.banned') },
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
                    get error() { return admin.bannedFailure(); },
                    get title() { return locale.t('state.errorTitle'); },
                    get lead() { return locale.t('state.errorLead'); },
                    onRetry: () => void admin.refresh()
                })
            }),
            Show({
                get when() { return none(); },
                children: () => EmptyState({ icon: 'block', get title() { return locale.t('groups.bannedEmpty'); }, class: 'py-8' })
            }),
            h('ul',
                {
                    class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-2 empty:hidden',
                    'aria-label': () => locale.t('groups.tab.banned')
                },
                For({
                    get each() { return kept(); },
                    key: (one) => one.person.handle,
                    children: (one) => h('li', {},
                        FriendRow({
                            get person() { return one().person; },
                            get subtitle()
                            {
                                return locale.t(
                                    'groups.bannedWhen',
                                    { when: locale.relative(Date.parse(one().at), { style: 'short' }) }
                                );
                            },
                            get actions()
                            {
                                return Button({
                                    variant: 'outline',
                                    size: 'sm',
                                    onClick: () => unban(one()),
                                    children: () => locale.t('groups.unban')
                                });
                            }
                        })
                    )
                })
            )
        );
    });
}
