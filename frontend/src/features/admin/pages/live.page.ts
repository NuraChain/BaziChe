import { createResource, useHead, createSignal, onMount, createMemo, h, Show, For, componentScope } from 'azerothjs';

import type { AdminLive } from '../../../../../backend/src/contract.ts';
import { client } from '../../../shared/api/api.ts';
import AdminEmpty from '../components/admin-empty.component.ts';
import LiveRow, { LIVE_COLUMNS, type AdminLiveRow } from '../components/live-row.component.ts';
import AdminHead from '../components/admin-head.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import LoadMore from '../../../shared/ui/load-more.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { whileSeen } from '../../../shared/lib/while-seen.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

interface Tail
{
    from: AdminLive;
    rows: AdminLiveRow[];
    cursor: string | undefined;
}

export default function LivePage()
{
    return componentScope(() =>
    {
        const locale = useLocale();

        useHead({ title: () => locale.t('admin.section.live') });
        const [tail, setTail] = createSignal(null as Tail | null);
        const [paging, setPaging] = createSignal(false);
        const first = createResource(() => client.admin.live({ query: {} }), { name: 'admin.live' });
        onMount(() => {
            return whileSeen(() => void first.refetch());
        });
        const page = createMemo(() => first.data() ?? null);
        const trouble = createMemo(() => first.error());
        const waiting = createMemo(() => page() === null && trouble() === null);
        const failed = createMemo(() => page() === null && trouble() !== null);
        const continued = createMemo(() =>
        {
            const tailNow = tail();
            return tailNow !== null && tailNow.from === page() ? tailNow : null;
        });
        const rows = createMemo(() =>
        {
            const pageNow = page();
            return pageNow === null ? [] : [...pageNow.rows, ...(continued()?.rows ?? [])];
        });
        const cursor = createMemo(() =>
        {
            const continuedNow = continued();
            return continuedNow === null ? page()?.cursor : continuedNow.cursor;
        });
        const more = createMemo(() => cursor() !== undefined);
        const listed = createMemo(() => rows().length > 0);
        const empty = createMemo(() => page() !== null && rows().length === 0);
        const total = createMemo(() => page()?.total ?? 0);
        const count = createMemo(() => locale.n(total()));
        const countLabel = createMemo(() => locale.plural('admin.live.count', total()));
        const older = async () =>
        {
            const from = page();
            const after = cursor();
            const kept = continued()?.rows ?? [];

            if (from === null || after === undefined || paging())
            {
                return;
            }

            setPaging.set(true);

            await attempt((async () =>
            {
                const next = await client.admin.live({ query: { cursor: after } });

                if (first.data() === from)
                {
                    setTail.set({ from, rows: [...kept, ...next.rows], cursor: next.cursor });
                }
            })());

            setPaging.set(false);
        };

        return h('div', { class: 'flex flex-col gap-6 @container' },
            AdminHead({
                get title() { return locale.t('admin.section.live'); },
                get lead() { return locale.t('admin.live.lead'); },
                get how() { return locale.t('admin.live.how'); }
            }),
            h('div', { class: 'flex flex-wrap items-center gap-3' },
                Button({
                    variant: 'outline',
                    size: 'sm',
                    leading: 'refresh',
                    onClick: () => void first.refetch(),
                    children: () => locale.t('admin.overview.read')
                }),
                h('span', { class: 'text-ui-sm text-muted', 'data-count': true },
                    h('span', { class: 'tally font-semibold text-text' }, () => count()),
                    ' ',
                    () => countLabel()
                )
            ),
            Show({
                get when() { return waiting(); },
                children: () => Skeleton({ get lines() { return 5; }, avatar: true })
            }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({
                    get error() { return trouble(); },
                    get title() { return locale.t('admin.live.failed'); },
                    onRetry: () => void first.refetch()
                })
            }),
            Show({
                get when() { return empty(); },
                children: () => AdminEmpty({ icon: 'signal', get title() { return locale.t('admin.live.none'); } })
            }),
            Show({
                get when() { return listed(); },
                children: () => h('div', { class: 'flex flex-col' },
                    h('div', { class: 'overflow-hidden rounded-panel border border-line bg-field' },
                        h('div',
                            {
                                'aria-hidden': 'true',
                                'data-columns': true,
                                class: () => `hidden gap-x-4 border-b border-line px-4 py-2.5 text-ui-xs font-semibold text-faint @2xl:grid ${ LIVE_COLUMNS }`
                            },
                            h('span', { class: 'col-start-2' }, () => locale.t('admin.live.column.person')),
                            h('span', {}, () => locale.t('admin.live.column.doing')),
                            h('span', {}, () => locale.t('admin.live.column.since'))
                        ),
                        h('ul', { class: 'divide-y divide-line', 'data-live': true },
                            For({
                                get each() { return rows(); },
                                key: (one) => one.handle,
                                children: (row) => h('li', { 'data-person': () => row().handle },
                                    LiveRow({ get row() { return row(); } })
                                )
                            })
                        )
                    ),
                    Show({
                        get when() { return more(); },
                        children: () => LoadMore({
                            get label() { return locale.t('admin.live.more'); },
                            get loading() { return paging(); },
                            onMore: () => void older()
                        })
                    })
                )
            })
        );
    });
}
