import { createResource, createSignal, createMemo, h, Show, For, componentScope } from 'azerothjs';

import type { AdminTables } from '../../../../../backend/src/contract.ts';
import { client } from '../../../shared/api/api.ts';
import { GAMES } from '../../../shared/data/games.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { createGuesses } from '../../../shared/lib/guess.ts';
import { whyStaffRefused } from '../lib/staff-words.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import LoadMore from '../../../shared/ui/load-more.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import AdminEmpty from './admin-empty.component.ts';
import type { PlayReader } from './match-row.component.ts';
import ReasonSheet from './reason-sheet.component.ts';
import WaitingRow, { TABLE_COLUMNS, type AdminTableRow } from './waiting-row.component.ts';

interface Tail
{
    from: AdminTables;
    rows: AdminTableRow[];
    cursor: string | undefined;
}

export default function PlayTables(props: { reader?: PlayReader; onClosed?: () => Promise<unknown> })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const overlay = useOverlay();
        const [tail, setTail] = createSignal(null as Tail | null);
        const [paging, setPaging] = createSignal(false);
        const first = createResource(() => client.admin.waitingTables({ query: {} }), { name: 'admin.play.tables' });

        const guesses = createGuesses<AdminTableRow[]>();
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
            return pageNow === null ? [] : guesses.over([...pageNow.rows, ...(continued()?.rows ?? [])]);
        });
        const cursor = createMemo(() =>
        {
            const continuedNow = continued();
            return continuedNow === null ? page()?.cursor : continuedNow.cursor;
        });
        const more = createMemo(() => cursor() !== undefined);
        const listed = createMemo(() => rows().length > 0);
        const empty = createMemo(() => page() !== null && rows().length === 0);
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
                const next = await client.admin.waitingTables({ query: { cursor: after } });

                if (first.data() === from)
                {
                    setTail.set({ from, rows: [...kept, ...next.rows], cursor: next.cursor });
                }
            })());

            setPaging.set(false);
        };

        const nameOf = (game: string) =>
        {
            const known = GAMES.find((one) => one.id === game);

            return known === undefined ? game : locale.t(known.nameKey);
        };

        const reread = async () =>
        {
            await Promise.all([first.refetch(), props.onClosed?.()]);

            if (first.error() !== null)
            {
                throw first.error();
            }

            guesses.landed();
        };

        const close = async (row: AdminTableRow) =>
        {
            const game = nameOf(row.game);
            const reason = await overlay.open(
                ReasonSheet,
                {
                    title: locale.t('admin.play.close.ask', { game, code: row.code.toUpperCase() }),
                    lead: locale.t('admin.play.close.askLead'),
                    confirm: locale.t('admin.play.close.confirm'),
                    destructive: true
                },
                { label: locale.t('admin.section.play') }
            ).closed;

            if (typeof reason !== 'string')
            {
                return;
            }

            const sent = guesses.during(
                (held) => held.filter((one) => one.id !== row.id),
                () => client.admin.closeTable({ params: { id: row.id }, input: { reason } }),
                reread
            );

            if (!await attempt(sent, locale.t('admin.play.close.done', { game, code: row.code.toUpperCase() }), whyStaffRefused))
            {
                await Promise.all([first.refetch(), props.onClosed?.()]);
            }
        };

        return h('div', { class: 'flex flex-col', 'data-tables': true },
            Show({
                get when() { return waiting(); },
                children: () => Skeleton({ get lines() { return 4; }, avatar: true })
            }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({
                    get error() { return trouble(); },
                    get title() { return locale.t('admin.play.listFailed'); },
                    onRetry: () => void first.refetch()
                })
            }),
            Show({
                get when() { return empty(); },
                children: () => AdminEmpty({
                    icon: 'seat',
                    get title() { return locale.t('admin.play.tables.none'); },
                    get lead() { return locale.t('admin.play.tables.noneLead'); }
                })
            }),
            Show({
                get when() { return listed(); },
                children: () => h('div', { class: 'flex flex-col' },
                    h('div', { class: 'overflow-hidden rounded-panel border border-line bg-field' },
                        h('div',
                            {
                                'aria-hidden': 'true',
                                'data-columns': true,
                                class: () => `hidden gap-x-4 border-b border-line px-4 py-2.5 text-ui-xs font-semibold text-faint @3xl:grid ${ TABLE_COLUMNS }`
                            },
                            h('span', { class: 'col-start-2' }, () => locale.t('admin.play.column.table')),
                            h('span', {}, () => locale.t('admin.play.column.seated'))
                        ),
                        h('ul', { class: 'divide-y divide-line', 'data-table-list': true },
                            For({
                                get each() { return rows(); },
                                key: (one) => one.id,
                                children: (row) => h('li', {},
                                    WaitingRow({
                                        get table() { return row(); },
                                        get reader() { return props.reader; },
                                        onClose: () => void close(row())
                                    })
                                )
                            })
                        )
                    ),
                    Show({
                        get when() { return more(); },
                        children: () => LoadMore({
                            get label() { return locale.t('admin.play.more'); },
                            get loading() { return paging(); },
                            onMore: () => void older()
                        })
                    })
                )
            })
        );
    });
}
