import { createSignal, createMemo, onMount, h, Show, For, componentScope } from 'azerothjs';

import { runtime } from '../../../shared/lib/runtime.ts';
import { useCallHistory } from '../stores/call-history.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import LoadMore from '../../../shared/ui/load-more.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import CallHistoryRow from './call-history-row.component.ts';

const MINUTE_MS = 60_000;

/**
 * The Calls tab (MS-D39): the reader's calls that ended, newest first, thirty a page under "Show
 * older calls", read when the tab is opened and again whenever the reader's calls change. A call
 * is listed once the server has it as ended; nothing is said to be empty before the read has
 * answered, and a read that fails keeps what was on screen.
 */
export default function CallHistory(props: { pane: boolean })
{
    return componentScope(() =>
    {
        const history = useCallHistory();
        const locale = useLocale();

        /** What a row's time is measured against: a call of today says its time until midnight, then its weekday. */
        const [now, setNow] = createSignal(runtime().clock.now());
        const calls = createMemo(() => history.calls());
        const stand = createMemo(() => history.reading());
        const reading = createMemo(() => stand() === 'reading');
        const failed = createMemo(() => stand() === 'failed');
        const listed = createMemo(() => stand() === 'read' && calls().length > 0);
        const none = createMemo(() => stand() === 'read' && calls().length === 0);
        const stale = createMemo(() => stand() === 'read' && history.failure() !== null);
        const older = createMemo(() => listed() && history.hasMore());
        const moreFailed = createMemo(() => listed() && history.moreFailure() !== null);
        const pane = createMemo(() => props.pane);
        onMount(() => {
            const close = history.open();
            const untick = runtime().clock.every(MINUTE_MS, () => setNow.set(runtime().clock.now()));

            return () =>
            {
                untick();
                close();
            };
        });

        return h('div', { 'data-call-history': true, class: () => pane() ? 'px-2 pb-3' : '' },
            Show({
                get when() { return reading(); },
                children: () => h('ul',
                    {
                        class: 'flex flex-col gap-0.5',
                        'aria-busy': 'true',
                        'data-reading': true,
                        'aria-label': () => locale.t('common.loading')
                    },
                    For({
                        get each() { return [0, 1, 2, 3]; },
                        key: (row) => row,
                        children: (row) => h('li', { class: 'flex items-center gap-3 rounded-tile px-3 py-3' },
                            Skeleton({ class: 'h-11 w-11 shrink-0 rounded-full' }),
                            h('span', { class: 'flex min-w-0 flex-1 flex-col gap-2' },
                                Skeleton({ class: 'h-3.5 w-32' }),
                                Skeleton({ get class() { return row() % 2 === 0 ? 'h-3 w-44' : 'h-3 w-28'; } })
                            )
                        )
                    })
                )
            }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({
                    get title() { return locale.t('calls.history.failed'); },
                    get error() { return history.failure(); },
                    onRetry: () => history.refresh()
                })
            }),
            Show({
                get when() { return none(); },
                children: () => EmptyState({
                    icon: 'call',
                    get title() { return locale.t('calls.history.empty'); },
                    get lead() { return locale.t('calls.history.emptyLead'); },
                    class: 'py-10'
                })
            }),
            Show({
                get when() { return stale(); },
                children: () => ErrorState({
                    compact: true,
                    get title() { return locale.t('calls.history.failed'); },
                    get error() { return history.failure(); },
                    onRetry: () => history.refresh(),
                    class: 'px-3'
                })
            }),
            Show({
                get when() { return listed(); },
                children: () => h('ul',
                    {
                        class: () => pane()
                            ? 'flex flex-col gap-0.5'
                            : 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-1.5',
                        'aria-label': () => locale.t('chats.tab.calls')
                    },
                    For({
                        get each() { return calls(); },
                        key: (call) => call.id,
                        children: (call) => h('li', {},
                            CallHistoryRow({ get call() { return call(); }, get now() { return now(); } })
                        )
                    })
                )
            }),
            Show({
                get when() { return moreFailed(); },
                children: () => ErrorState({
                    compact: true,
                    get error() { return history.moreFailure(); },
                    onRetry: () => void history.more(),
                    class: 'px-3 pt-3'
                })
            }),
            Show({
                get when() { return older(); },
                children: () => LoadMore({
                    get label() { return locale.t('calls.history.older'); },
                    get loading() { return history.paging(); },
                    class: 'pt-3',
                    onMore: () => void history.more()
                })
            })
        );
    });
}
