import { onMount, createMemo, h, Show, For, componentScope } from 'azerothjs';

import { worded } from '../lib/group-words.ts';
import { useGroupAdmin } from '../stores/group-admin.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import LoadMore from '../../../shared/ui/load-more.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import GroupLogEntry from './group-log-entry.component.ts';

/** What the staff did in a group, newest first, older ones a page at a time. */
export default function GroupLog()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const admin = useGroupAdmin();
        onMount(() => {
            admin.want('log');
        });
        const rows = createMemo(() => admin.log().filter(worded));
        const reading = createMemo(() => admin.logReading() === 'reading' && rows().length === 0);
        const failed = createMemo(() => admin.logReading() === 'failed' && rows().length === 0);
        const none = createMemo(() => admin.logReading() === 'read' && rows().length === 0);
        const older = createMemo(() => admin.logHasMore());

        return h('section', { class: 'flex flex-col gap-3', 'aria-label': () => locale.t('groups.tab.log') },
            Show({
                get when() { return reading(); },
                children: () => h('div', { class: 'flex flex-col gap-2', 'data-reading': true },
                    h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                    Skeleton({ class: 'h-14 w-full rounded-tile' })
                )
            }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({
                    compact: true,
                    get error() { return admin.logFailure(); },
                    get title() { return locale.t('state.errorTitle'); },
                    get lead() { return locale.t('state.errorLead'); },
                    onRetry: () => void admin.refresh()
                })
            }),
            Show({
                get when() { return none(); },
                children: () => EmptyState({ icon: 'history', get title() { return locale.t('groups.logEmpty'); }, class: 'py-8' })
            }),
            h('ol',
                {
                    class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field empty:hidden',
                    'aria-label': () => locale.t('groups.tab.log')
                },
                For({
                    get each() { return rows(); },
                    key: (row) => row.id,
                    children: (row) => h('li', {}, GroupLogEntry({ get row() { return row(); } }))
                })
            ),
            Show({
                get when() { return older(); },
                children: () => LoadMore({
                    get label() { return locale.t('groups.logMore'); },
                    icon: 'history',
                    onMore: () => void admin.logMore()
                })
            })
        );
    });
}
