import { createResource, untrack, useHead, createMemo, createSignal, createEffect, h, Show, For, componentScope } from 'azerothjs';

import { REPORT_LISTS, type ReportList } from '../../../../../backend/src/contract.ts';
import type { AdminReports } from '../../../../../backend/src/contract.ts';
import { client } from '../../../shared/api/api.ts';
import AdminEmpty from '../components/admin-empty.component.ts';
import ReportRow, { REPORT_COLUMNS, type AdminReportRow } from '../components/report-row.component.ts';
import AdminHead from '../components/admin-head.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import FilterBar from '../../../shared/ui/filter-bar.component.ts';
import LoadMore from '../../../shared/ui/load-more.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { useAddress } from '../../../shared/lib/page-param.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useReports } from '../stores/reports.store.ts';

interface Tail
{
    from: AdminReports;
    rows: AdminReportRow[];
    cursor: string | undefined;
}

const LIST_WORDS: Record<ReportList, MessageKey> = {
    received: 'admin.reports.list.received',
    reviewed: 'admin.reports.list.reviewed',
    actioned: 'admin.reports.list.actioned',
    all: 'admin.reports.list.all'
};

const queryOf = (list: ReportList) => (list === 'received' ? {} : { status: list });

export default function ReportsPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const address = useAddress();
        const desk = useReports();

        useHead({ title: () => locale.t('admin.section.reports') });
        const list = createMemo(() => REPORT_LISTS.find((one) => one === address.text('status')) ?? 'received');
        const [tail, setTail] = createSignal(null as Tail | null);
        const [paging, setPaging] = createSignal(false);
        const first = createResource(() => list(), (asked) => client.admin.reports({ query: queryOf(asked) }), { name: 'admin.reports' });
        const page = createMemo(() => first.data() ?? null);
        createEffect(() => {
            const answered = page();

            if (answered !== null)
            {
                untrack(() => desk.told(answered.waiting));
            }
        });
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
        const quiet = createMemo(() => list() === 'received');
        const blank = createMemo(() => locale.t(quiet() ? 'admin.reports.none' : 'admin.reports.noneListed'));
        const blankLead = createMemo(() => quiet() ? locale.t('admin.reports.noneLead') : undefined);
        const lists = createMemo(() => REPORT_LISTS.map((one) => { const pageNow = page(); return ({
            id: one,
            label: locale.t(LIST_WORDS[one]),
            ...(one === 'received' && pageNow !== null ? { count: pageNow.waiting } : {})
        }); }));
        const choose = (id: string) =>
        {
            address.write({ status: id === 'received' ? '' : id });
        };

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
                const next = await client.admin.reports({ query: { ...queryOf(list()), cursor: after } });

                if (first.data() === from)
                {
                    setTail.set({ from, rows: [...kept, ...next.rows], cursor: next.cursor });
                    desk.told(next.waiting);
                }
            })());

            setPaging.set(false);
        };

        return h('div', { class: 'flex flex-col gap-6 @container' },
            AdminHead({
                get title() { return locale.t('admin.section.reports'); },
                get lead() { return locale.t('admin.reports.lead'); },
                get how() { return locale.t('admin.reports.how'); }
            }),
            FilterBar({
                get items() { return lists(); },
                get value() { return list(); },
                get label() { return locale.t('admin.reports.lists'); },
                get onChange() { return choose; }
            }),
            Show({
                get when() { return waiting(); },
                children: () => Skeleton({ get lines() { return 5; }, avatar: true })
            }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({
                    get error() { return trouble(); },
                    get title() { return locale.t('admin.reports.failed'); },
                    onRetry: () => void first.refetch()
                })
            }),
            Show({
                get when() { return empty(); },
                children: () => AdminEmpty({ icon: 'flag', get title() { return blank(); }, get lead() { return blankLead(); } })
            }),
            Show({
                get when() { return listed(); },
                children: () => h('div', { class: 'flex flex-col' },
                    h('div', { class: 'overflow-hidden rounded-panel border border-line bg-field' },
                        h('div',
                            {
                                'aria-hidden': 'true',
                                'data-columns': true,
                                class: () => `hidden gap-x-4 border-b border-line px-4 py-2.5 text-ui-xs font-semibold text-faint @3xl:grid ${ REPORT_COLUMNS }`
                            },
                            h('span', { class: 'col-start-2' }, () => locale.t('admin.reports.column.report')),
                            h('span', {}, () => locale.t('admin.reports.column.reason')),
                            h('span', {}, () => locale.t('admin.reports.column.filed')),
                            h('span', {}, () => locale.t('admin.reports.column.status'))
                        ),
                        h('ul', { class: 'divide-y divide-line', 'data-reports': true },
                            For({
                                get each() { return rows(); },
                                key: (one) => one.id,
                                children: (row) => h('li', {}, ReportRow({ get report() { return row(); } }))
                            })
                        )
                    ),
                    Show({
                        get when() { return more(); },
                        children: () => LoadMore({
                            get label() { return locale.t('admin.reports.more'); },
                            get loading() { return paging(); },
                            onMore: () => void older()
                        })
                    })
                )
            })
        );
    });
}
