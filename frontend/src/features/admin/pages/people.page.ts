import { createResource, untrack, useHead, createMemo, createSignal, onMount, h, Show, For, componentScope } from 'azerothjs';

import { PEOPLE_LISTS, type PeopleList } from '../../../../../backend/src/contract.ts';
import type { AdminPeople } from '../../../../../backend/src/contract.ts';
import { client } from '../../../shared/api/api.ts';
import AdminEmpty from '../components/admin-empty.component.ts';
import PersonRow, { PEOPLE_COLUMNS, type AdminPersonRow } from '../components/person-row.component.ts';
import AdminHead from '../components/admin-head.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import FilterBar from '../../../shared/ui/filter-bar.component.ts';
import LoadMore from '../../../shared/ui/load-more.component.ts';
import SearchInput from '../../../shared/ui/search-input.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { useAddress } from '../../../shared/lib/page-param.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { SEARCH_FIELD, keyboardTo } from '../../../shared/lib/way-back.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { SEARCH_PAUSE_MS } from '../../../shared/lib/search.service.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

interface Asked
{
    list: PeopleList;
    q: string;
}

interface Tail
{
    from: AdminPeople;
    rows: AdminPersonRow[];
    cursor: string | undefined;
}

const LIST_WORDS: Record<PeopleList, MessageKey> = {
    newest: 'admin.people.list.newest',
    suspended: 'admin.people.list.suspended',
    minors: 'admin.people.list.minors',
    staff: 'admin.people.list.staff',
    reported: 'admin.people.list.reported'
};

const queryOf = (asked: Asked) => ({
    ...(asked.list === 'newest' ? {} : { list: asked.list }),
    ...(asked.q === '' ? {} : { q: asked.q })
});

export default function PeoplePage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const address = useAddress();

        useHead({ title: () => locale.t('admin.section.people') });
        const list = createMemo(() => PEOPLE_LISTS.find((one) => one === address.text('list')) ?? 'newest');
        const q = createMemo(() => address.text('q').trim());
        const [typed, setTyped] = createSignal(untrack(() => address.text('q')));
        const [tail, setTail] = createSignal(null as Tail | null);
        const [paging, setPaging] = createSignal(false);
        let pending: (() => void) | null = null;

        const first = createResource(() => ({ list: list(), q: q() }), (asked) => client.admin.people({ query: queryOf(asked) }), { name: 'admin.people' });
        onMount(() => {
            return () =>
            {
                pending?.();
                pending = null;
            };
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
        const narrowed = createMemo(() => q() !== '' || list() !== 'newest');
        const blank = createMemo(() => locale.t(narrowed() ? 'admin.people.noneFound' : 'admin.people.none'));
        const lists = createMemo(() => PEOPLE_LISTS.map((one) => ({ id: one, label: locale.t(LIST_WORDS[one]) })));
        const apply = () =>
        {
            pending?.();
            pending = null;
            address.write({ q: typed().trim() });
        };

        const search = (value: string) =>
        {
            setTyped.set(value);
            pending?.();
            pending = runtime().clock.after(SEARCH_PAUSE_MS, apply);
        };

        const choose = (id: string) =>
        {
            address.write({ list: id === 'newest' ? '' : id });
        };

        let toolbar: HTMLElement | null = null;

        const everybody = () =>
        {
            keyboardTo(toolbar, SEARCH_FIELD);
            setTyped.set('');
            address.write({ q: '', list: '' });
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
                const next = await client.admin.people({ query: { ...queryOf({ list: list(), q: q() }), cursor: after } });

                if (first.data() === from)
                {
                    setTail.set({ from, rows: [...kept, ...next.rows], cursor: next.cursor });
                }
            })());

            setPaging.set(false);
        };

        return h('div', { class: 'flex flex-col gap-6 @container' },
            AdminHead({
                get title() { return locale.t('admin.section.people'); },
                get lead() { return locale.t('admin.people.lead'); }
            }),
            h('div',
                {
                    class: 'flex flex-col gap-3 @2xl:flex-row @2xl:items-center @2xl:gap-4',
                    'data-toolbar': true,
                    ref: (element: HTMLDivElement) => toolbar = element
                },
                SearchInput({
                    class: '@2xl:w-80 @2xl:shrink-0',
                    get value() { return typed(); },
                    get label() { return locale.t('admin.people.search'); },
                    get placeholder() { return locale.t('admin.people.search'); },
                    get onInput() { return search; },
                    get onEnter() { return apply; }
                }),
                FilterBar({
                    class: 'min-w-0 @2xl:flex-1',
                    get items() { return lists(); },
                    get value() { return list(); },
                    get label() { return locale.t('admin.people.lists'); },
                    get onChange() { return choose; }
                })
            ),
            Show({
                get when() { return waiting(); },
                children: () => Skeleton({ get lines() { return 5; }, avatar: true })
            }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({
                    get error() { return trouble(); },
                    get title() { return locale.t('admin.people.failed'); },
                    onRetry: () => void first.refetch()
                })
            }),
            Show({
                get when() { return empty(); },
                children: () => AdminEmpty({
                    icon: 'people',
                    get title() { return blank(); },
                    get action() { return narrowed() ? locale.t('admin.people.everybody') : undefined; },
                    get onAction() { return everybody; }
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
                                class: () => `hidden gap-4 border-b border-line px-4 py-2.5 text-ui-xs font-semibold text-faint @2xl:grid ${ PEOPLE_COLUMNS }`
                            },
                            h('span', {}, () => locale.t('admin.people.column.person')),
                            h('span', {}, () => locale.t('admin.people.column.wallet')),
                            h('span', {}, () => locale.t('admin.people.column.joined')),
                            h('span', {}, () => locale.t('admin.people.column.status'))
                        ),
                        h('ul', { class: 'divide-y divide-line', 'data-people': true },
                            For({
                                get each() { return rows(); },
                                key: (one) => one.handle,
                                children: (row) => h('li', {}, PersonRow({ get person() { return row(); } }))
                            })
                        )
                    ),
                    Show({
                        get when() { return more(); },
                        children: () => LoadMore({
                            get label() { return locale.t('admin.people.more'); },
                            get loading() { return paging(); },
                            onMore: () => void older()
                        })
                    })
                )
            })
        );
    });
}
