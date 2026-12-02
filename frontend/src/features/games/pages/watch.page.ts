import { createResource, untrack, useHead, useNavigate, useQuery, createMemo, createEffect, createSignal, onMount, h, Show, For, componentScope } from 'azerothjs';

import Page from '../../../shared/ui/page.component.ts';
import PageHeader from '../../../shared/ui/page-header.component.ts';
import GameIcon from '../components/game-icon.component.ts';
import AvatarGroup from '../../../shared/ui/avatar-group.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import FilterBar from '../../../shared/ui/filter-bar.component.ts';
import Pagination from '../../../shared/ui/pagination.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import { GAMES, type GameId } from '../../../shared/data/games.ts';
import { playerName } from '../lib/player-name.ts';
import { client } from '../../../shared/api/api.ts';
import { pagingFor, visible } from '../../../shared/lib/pagination.ts';
import { usePageParams } from '../../../shared/lib/page-param.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { FIRST_CHIP, keyboardTo } from '../../../shared/lib/way-back.ts';
import { useDevice } from '../../../shared/stores/device.store.ts';
import { useCatalogue } from '../stores/catalogue.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useRealtime } from '../../../shared/api/realtime.store.ts';

const MINUTE_MS = 60_000;

const WATCH_PAGE = 12;

export default function WatchPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const people = usePeople();
        const catalogue = useCatalogue();
        const realtime = useRealtime();

        const query = useQuery();
        const { replace } = useNavigate();
        const picked = createMemo(() => typeof query().game === 'string' && GAMES.some((game) => game.id === query().game) ? query().game as string : 'all');
        const tables = createResource(
            () => picked(),
            (game) => client.tables.watchable({ query: game === 'all' ? {} : { game } }),
            { name: 'tables.watching' }
        );
        const rows = createMemo(() => tables.data()?.tables ?? []);
        const device = useDevice();

        const pages = usePageParams(['page']);
        const page = createMemo(() => pages.page('page'));
        const paging = createMemo(() => pagingFor(device.posture() === 'phone'));
        const shown = createMemo(() => visible(rows(), WATCH_PAGE, page(), paging()));
        const loading = createMemo(() => tables.loading() && tables.data() === undefined);
        const failed = createMemo(() => tables.error() !== null && rows().length === 0);
        const listed = createMemo(() => rows().length > 0);
        const nobody = createMemo(() => !loading() && !failed() && !listed());
        createEffect(() => {
            const handles = rows().flatMap((row) => row.players);

            if (handles.length > 0)
            {
                void people.want(handles);
            }
        });
        const [minute, setMinute] = createSignal(runtime().clock.now());
        const asOf = createMemo(() => Math.max(minute(), ...rows().map((row) => Date.parse(row.startedAt))));
        let marked: string | null | undefined;
        createEffect(() => {
            const mark = catalogue.watching();

            if (marked !== undefined && mark !== marked)
            {
                untrack(() => void tables.refetch());
            }

            marked = mark;
        });
        onMount(() => {
            const untick = runtime().clock.every(MINUTE_MS, () => setMinute.set(runtime().clock.now()));
            const unring = realtime.onNudge((scope) =>
            {
                if (scope === 'table' && realtime.status() !== 'connected')
                {
                    void tables.refetch();
                }
            });

            return () =>
            {
                untick();
                unring();
            };
        });
        const choices = createMemo(() => [
            { id: 'all', label: locale.t('watch.page.all') },
            ...GAMES.map((game) => ({ id: game.id, label: locale.t(game.nameKey), icon: undefined }))
        ]);
        const narrowed = createMemo(() => picked() !== 'all');
        const pickedName = createMemo(() => choices().find((choice) => choice.id === picked())?.label ?? '');
        let filters: HTMLElement | null = null;

        const showEvery = () =>
        {
            keyboardTo(filters, FIRST_CHIP);
            void replace('/app/watch');
        };

        const nameOf = (handle: string) =>
        {
            const person = people.byHandle(handle);

            return person === null ? handle : locale.text(person.displayName);
        };

        useHead({ title: () => locale.t('watch.page.title') });

        return Page({
            get label() { return locale.t('watch.page.title'); },
            children: () => [
                PageHeader({
                    get title() { return locale.t('watch.page.title'); },
                    get lead() { return locale.t('watch.page.lead'); }
                }),
                h('div', { class: 'flex flex-col gap-4' },
                    h('div', { ref: (element: HTMLDivElement) => filters = element },
                        FilterBar({
                            get items() { return choices(); },
                            get value() { return picked(); },
                            get label() { return locale.t('watch.page.filter'); },
                            onChange: (id) =>
                            {
                                void replace(id === 'all' ? '/app/watch' : `/app/watch?game=${ id }`);
                            }
                        })
                    ),
                    Show({
                        get when() { return loading(); },
                        children: () => h('div', { class: 'flex flex-col gap-2', 'data-reading': true },
                            h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                            Skeleton({ class: 'h-16 w-full rounded-tile' }),
                            Skeleton({ class: 'h-16 w-full rounded-tile' }),
                            Skeleton({ class: 'h-16 w-full rounded-tile' })
                        )
                    }),
                    Show({
                        get when() { return failed(); },
                        children: () => ErrorState({
                            get error() { return tables.error(); },
                            get title() { return locale.t('state.errorTitle'); },
                            get lead() { return locale.t('state.errorLead'); },
                            onRetry: () => void tables.refetch(),
                            class: 'py-10'
                        })
                    }),
                    Show({
                        get when() { return nobody(); },
                        children: () => Show({
                            get when() { return narrowed(); },
                            fallback: () => EmptyState({
                                icon: 'activity',
                                get title() { return locale.t('watch.page.empty'); },
                                get lead() { return locale.t('watch.page.emptyLead'); },
                                get action() { return locale.t('app.nav.games'); },
                                to: '/app/games',
                                class: 'py-10'
                            }),
                            children: () => EmptyState({
                                icon: 'activity',
                                get title() { return locale.t('watch.page.emptyGame', { game: pickedName() }); },
                                get lead() { return locale.t('watch.page.emptyLead'); },
                                get action() { return locale.t('watch.page.every'); },
                                wayBack: true,
                                get onAction() { return showEvery; },
                                class: 'py-10'
                            })
                        })
                    }),
                    Show({
                        get when() { return listed(); },
                        children: () => h('ul',
                            {
                                class: 'flex flex-col divide-y divide-line overflow-hidden rounded-panel border border-line bg-field',
                                'aria-label': () => locale.t('watch.page.title')
                            },
                            For({
                                get each() { return shown(); },
                                key: (row) => row.id,
                                children: (row) => h('li', { class: 'flex min-w-0 items-center gap-3 px-3 py-2.5' },
                                    GameIcon({
                                        get game() { return row().game as GameId; },
                                        class: 'h-10 w-10 shrink-0'
                                    }),
                                    h('span', { class: 'flex min-w-0 flex-1 flex-col gap-0.5' },
                                        h('span', { class: 'flex min-w-0 items-center gap-2' },
                                            h('span', { class: 'shrink-0 text-ui-sm font-semibold text-text' },
                                                () => locale.t(catalogue.byId(row().game as GameId).nameKey)
                                            ),
                                            h('span', { class: 'min-w-0 truncate text-ui-2xs text-muted' },
                                                () => locale.t(
                                                    'watch.page.started',
                                                    {
                                                        when: locale.relative(
                                                            new Date(row().startedAt),
                                                            { now: asOf(), style: 'short' }
                                                        )
                                                    }
                                                )
                                            )
                                        ),
                                        h('span', { class: 'flex min-w-0 items-center gap-2' },
                                            AvatarGroup({
                                                get people()
                                                {
                                                    return row().players.map((handle) => people.byHandle(handle)).filter((one) => one !== null);
                                                },
                                                size: 'xs',
                                                get max() { return 4; }
                                            }),
                                            h('span', { class: 'min-w-0 truncate text-ui-xs text-muted', dir: 'auto' },
                                                () => row().players.map((who) => playerName(nameOf(who), row().aiPlayers?.includes(who), locale)).join(
                                                    locale.t('list.separator')
                                                )
                                            )
                                        )
                                    ),
                                    Button({
                                        variant: 'outline',
                                        size: 'sm',
                                        leading: 'activity',
                                        get to() { return `/app/play/${ row().id }`; },
                                        children: () => locale.t('watch.join')
                                    })
                                )
                            })
                        )
                    }),
                    Pagination({
                        get total() { return rows().length; },
                        get size() { return WATCH_PAGE; },
                        get page() { return page(); },
                        get mode() { return paging(); },
                        get label() { return locale.t('watch.page.title'); },
                        onPage: (next) => pages.turn('page', next)
                    })
                )
            ]
        });
    });
}
