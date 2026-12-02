import { createResource, useHead, createMemo, createSignal, h, Show, For, componentScope } from 'azerothjs';

import { CHECK_LISTS, type CheckList } from '../../../../../backend/src/contract.ts';
import type { AdminCheck, AdminChecks } from '../../../../../backend/src/contract.ts';
import { client } from '../../../shared/api/api.ts';
import AdminEmpty from '../components/admin-empty.component.ts';
import AdminHead from '../components/admin-head.component.ts';
import CheckRow from '../components/check-row.component.ts';
import ReasonSheet from '../components/reason-sheet.component.ts';
import When from '../../../shared/ui/when.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import FilterBar from '../../../shared/ui/filter-bar.component.ts';
import LoadMore from '../../../shared/ui/load-more.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { WATCH_WORDS } from '../../wallet/lib/check-words.ts';
import { createGuesses } from '../../../shared/lib/guess.ts';
import { useAddress } from '../../../shared/lib/page-param.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { whyStaffRefused } from '../lib/staff-words.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useSession } from '../../account/stores/session.store.ts';

interface Tail
{
    from: AdminChecks;
    rows: AdminCheck[];
    cursor: string | undefined;
}

interface Shown
{
    rows: AdminCheck[];
    open: number;
}

const LIST_WORDS: Record<CheckList, MessageKey> = {
    open: 'admin.checks.list.open',
    closed: 'admin.checks.list.closed',
    all: 'admin.checks.list.all'
};

const queryOf = (list: CheckList) => (list === 'open' ? {} : { list });

export default function ChecksPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const address = useAddress();
        const overlay = useOverlay();
        const session = useSession();

        useHead({ title: () => locale.t('admin.checks.title') });
        const list = createMemo(() => CHECK_LISTS.find((one) => one === address.text('list')) ?? 'open');
        const [tail, setTail] = createSignal(null as Tail | null);
        const [paging, setPaging] = createSignal(false);
        const first = createResource(() => list(), (asked) => client.admin.checks({ query: queryOf(asked) }), { name: 'admin.checks' });

        const guesses = createGuesses<Shown>();
        const page = createMemo(() => first.data() ?? null);
        const trouble = createMemo(() => first.error());
        const waiting = createMemo(() => page() === null && trouble() === null);
        const failed = createMemo(() => page() === null && trouble() !== null);
        const continued = createMemo(() =>
        {
            const tailNow = tail();
            return tailNow !== null && tailNow.from === page() ? tailNow : null;
        });
        const shown = createMemo(() =>
        {
            const pageNow = page();
            return pageNow === null
                ? { rows: [], open: 0 }
                : guesses.over({ rows: [...pageNow.rows, ...(continued()?.rows ?? [])], open: pageNow.open });
        });
        const rows = createMemo(() => shown().rows);
        const cursor = createMemo(() =>
        {
            const continuedNow = continued();
            return continuedNow === null ? page()?.cursor : continuedNow.cursor;
        });
        const more = createMemo(() => cursor() !== undefined);
        const watched = createMemo(() => (page()?.watching.length ?? 0) > 0);
        const off = createMemo(() => page() !== null && !watched());
        const listed = createMemo(() => watched() && rows().length > 0);
        const empty = createMemo(() => watched() && page() !== null && rows().length === 0);
        const blank = createMemo(() => locale.t(list() === 'open' ? 'admin.checks.none' : 'admin.checks.noneListed'));
        const blankLead = createMemo(() => list() === 'open' ? locale.t('admin.checks.noneLead') : undefined);
        const checkedAt = createMemo(() => page()?.checkedAt ?? '');
        const checked = createMemo(() => checkedAt() !== '');
        const families = createMemo(() => locale.list((page()?.watching ?? []).map((one) => locale.t(WATCH_WORDS[one])), { type: 'conjunction', style: 'long' }));
        const watching = createMemo(() => locale.t('admin.checks.watching', { families: families() }));
        const lists = createMemo(() => CHECK_LISTS.map((one) => ({
            id: one,
            label: locale.t(LIST_WORDS[one]),
            ...(one === 'open' && page() !== null ? { count: shown().open } : {})
        })));
        const choose = (id: string) =>
        {
            address.write({ list: id === 'open' ? '' : id });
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
                const next = await client.admin.checks({ query: { ...queryOf(list()), cursor: after } });

                if (first.data() === from)
                {
                    setTail.set({ from, rows: [...kept, ...next.rows], cursor: next.cursor });
                }
            })());

            setPaging.set(false);
        };

        const reread = async () =>
        {
            await first.refetch();

            if (first.error() !== null)
            {
                throw first.error();
            }

            guesses.landed();
        };

        const close = async (row: AdminCheck) =>
        {
            const reason = await overlay.open(
                ReasonSheet,
                {
                    title: locale.t('admin.checks.ask'),
                    lead: locale.t('admin.checks.askLead'),
                    confirm: locale.t('admin.checks.confirm')
                },
                { label: locale.t('admin.checks.title') }
            ).closed;

            if (typeof reason !== 'string')
            {
                return;
            }

            const by = session.account()?.handle ?? '';
            const at = new Date(runtime().clock.now()).toISOString();
            const sent = guesses.during(
                (held) => ({
                    open: Math.max(0, held.open - 1),
                    rows: list() === 'open'
                        ? held.rows.filter((one) => one.id !== row.id)
                        : held.rows.map((one) => (one.id === row.id ? { ...one, resolvedAt: at, resolution: 'staff' as const, staff: by, reason } : one))
                }),
                () => client.admin.closeCheck({ params: { id: row.id }, input: { reason } }),
                reread
            );

            if (!await attempt(sent, locale.t('admin.checks.done'), whyStaffRefused))
            {
                await first.refetch();
            }
        };

        return h('div', { class: 'flex flex-col gap-6 @container' },
            AdminHead({
                get title() { return locale.t('admin.checks.title'); },
                get lead() { return locale.t('admin.checks.lead'); },
                get how() { return locale.t('admin.checks.how'); },
                get back() { return ({ to: '/admin/money', label: locale.t('admin.section.money') }); },
                get actions()
                {
                    return Button({
                        variant: 'outline',
                        size: 'sm',
                        leading: 'refresh',
                        onClick: () => void first.refetch(),
                        children: () => locale.t('admin.checks.read')
                    });
                }
            }),
            Show({
                get when() { return watched(); },
                children: () => h('p', { class: 'facts text-ui-sm text-muted', 'data-checked': true },
                    Show({
                        get when() { return checked(); },
                        fallback: () => h('span', {}, () => locale.t('admin.checks.notYet')),
                        children: () => h('span', {},
                            () => locale.t('admin.checks.checked'),
                            ' ',
                            When({ get at() { return checkedAt(); } })
                        )
                    }),
                    h('span', { 'data-watching': true }, () => watching())
                )
            }),
            Show({
                get when() { return watched(); },
                children: () => FilterBar({
                    get items() { return lists(); },
                    get value() { return list(); },
                    get label() { return locale.t('admin.checks.lists'); },
                    get onChange() { return choose; }
                })
            }),
            Show({
                get when() { return waiting(); },
                children: () => Skeleton({ get lines() { return 4; }, avatar: true })
            }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({
                    get error() { return trouble(); },
                    get title() { return locale.t('admin.checks.failed'); },
                    onRetry: () => void first.refetch()
                })
            }),
            Show({
                get when() { return off(); },
                children: () => AdminEmpty({
                    icon: 'wallet',
                    get title() { return locale.t('admin.checks.off'); },
                    get lead() { return locale.t('admin.checks.offLead'); }
                })
            }),
            Show({
                get when() { return empty(); },
                children: () => AdminEmpty({ icon: 'check-circle', get title() { return blank(); }, get lead() { return blankLead(); } })
            }),
            Show({
                get when() { return listed(); },
                children: () => h('div', { class: 'flex flex-col' },
                    h('ul',
                        {
                            class: 'divide-y divide-line overflow-hidden rounded-panel border border-line bg-field',
                            'data-checks': true
                        },
                        For({
                            get each() { return rows(); },
                            key: (one) => one.id,
                            children: (row) => h('li', {},
                                CheckRow({ get check() { return row(); }, onClose: () => void close(row()) })
                            )
                        })
                    ),
                    Show({
                        get when() { return more(); },
                        children: () => LoadMore({
                            get label() { return locale.t('admin.checks.more'); },
                            get loading() { return paging(); },
                            onMore: () => void older()
                        })
                    })
                )
            })
        );
    });
}
