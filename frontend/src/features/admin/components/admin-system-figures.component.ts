import { onMount, createMemo, h, Show, For, componentScope } from 'azerothjs';

import { GAMES } from '../../../shared/data/games.ts';
import { newestFirst, totalsOf } from '../lib/system-admin.ts';
import { useAdminSystem } from '../stores/admin-system.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import AdminEmpty from './admin-empty.component.ts';
import When from '../../../shared/ui/when.component.ts';

/** What system players are doing now, per game, with the strategy that plays each; and what the decision runtime counted since the server started. */
export default function AdminSystemFigures()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const store = useAdminSystem();
        onMount(() => {
            store.want('system');
        });
        const nameOf = (game: string) =>
        {
            const known = GAMES.find((one) => one.id === game);

            return known === undefined ? game : locale.t(known.nameKey);
        };
        const held = createMemo(() => store.system());
        const waiting = createMemo(() => held() === null && !store.systemFailed());
        const failed = createMemo(() => store.systemFailed());
        const shown = createMemo(() => held() !== null);
        const totals = createMemo(() => totalsOf(held()?.games ?? []));
        const games = createMemo(() => (held()?.games ?? []).map((one) => ({
            ...one,
            name: nameOf(one.game),
            agent: one.strategy?.agent ?? '',
            version: one.strategy === undefined ? '' : locale.t('admin.systemPage.version', { version: one.strategy.version }),
            sees: one.strategy === undefined ? '' : locale.t(one.strategy.sees === 'open' ? 'admin.systemPage.sees.open' : 'admin.systemPage.sees.hidden'),
            played: one.strategy !== undefined
        })));
        const listed = createMemo(() => games().length > 0);
        const bare = createMemo(() => held() !== null && !listed());
        const ai = createMemo(() => held()?.ai ?? null);
        const errors = createMemo(() => newestFirst(ai()?.errors ?? []).map((one, at) => ({ ...one, key: `${ one.at }-${ at }`, name: nameOf(one.game) })));
        const erred = createMemo(() => errors().length > 0);
        const clean = createMemo(() => held() !== null && !erred());
        const tiles = createMemo(() => { const totalsNow = totals(); return [
            { id: 'seated', label: locale.t('admin.systemPage.seated'), value: locale.n(totalsNow.seated) },
            { id: 'playing', label: locale.t('admin.systemPage.playing'), value: locale.n(totalsNow.playing) },
            { id: 'live', label: locale.t('admin.systemPage.live'), value: locale.n(totalsNow.live) },
            { id: 'today', label: locale.t('admin.systemPage.today'), value: locale.n(totalsNow.today) }
        ]; });
        const aiTiles = createMemo(() => { const aiNow = ai(); return [
            { id: 'decisions', label: locale.t('admin.systemPage.decisions'), value: locale.n(aiNow?.decisions ?? 0) },
            { id: 'average', label: locale.t('admin.systemPage.averageMs'), value: locale.t('admin.systemPage.ms', { ms: Math.round(aiNow?.averageMs ?? 0) }) },
            { id: 'worst', label: locale.t('admin.systemPage.worstMs'), value: locale.t('admin.systemPage.ms', { ms: Math.round(aiNow?.worstMs ?? 0) }) },
            { id: 'fallbacks', label: locale.t('admin.systemPage.fallbacks'), value: locale.n(aiNow?.fallbacks ?? 0) }
        ]; });
        const pool = createMemo(() =>
        {
            const heldNow = held();
            return locale.t(
                'admin.systemPage.poolCounts',
                { size: heldNow?.pool.size ?? 0, retired: heldNow?.pool.retired ?? 0, most: heldNow?.most ?? 0 }
            );
        });

        return h('section',
            { class: 'flex flex-col gap-4', 'aria-labelledby': 'admin-system-now', 'data-system-figures': true },
            h('div', { class: 'flex flex-col gap-1' },
                h('h2', { id: 'admin-system-now', class: 'title text-ui-2xl text-text' },
                    () => locale.t('admin.systemPage.now')
                ),
                Show({
                    get when() { return shown(); },
                    children: () => h('p', { class: 'tabular-nums text-ui-md text-muted', 'data-system-pool-counts': true },
                        () => pool()
                    )
                })
            ),
            Show({ get when() { return waiting(); }, children: () => Skeleton({ get lines() { return 4; } }) }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({
                    get error() { return store.systemError(); },
                    compact: true,
                    get title() { return locale.t('admin.systemPage.figuresFailed'); },
                    onRetry: () => void store.refresh()
                })
            }),
            Show({
                get when() { return shown(); },
                children: () => h('div', { class: 'flex flex-col gap-4' },
                    h('dl', { class: 'grid grid-cols-2 gap-3 @2xl:grid-cols-4', 'data-system-totals': true },
                        For({
                            get each() { return tiles(); },
                            key: (tile) => tile.id,
                            children: (tile) => h('div', { class: 'flex flex-col gap-1 rounded-panel border border-line bg-field p-4' },
                                h('dt', { class: 'text-ui-xs text-muted' }, () => tile().label),
                                h('dd', { class: 'tally text-ui-xl font-semibold text-text' }, () => tile().value)
                            )
                        })
                    ),
                    h('div', { class: 'flex flex-col gap-2', 'data-system-per-game': true },
                        h('h3', { class: 'text-ui-lg font-semibold text-text' },
                            () => locale.t('admin.systemPage.perGame')
                        ),
                        Show({
                            get when() { return bare(); },
                            children: () => AdminEmpty({
                                icon: 'games',
                                get title() { return locale.t('admin.systemPage.gamesEmpty'); }
                            })
                        }),
                        Show({
                            get when() { return listed(); },
                            children: () => h('ul',
                                {
                                    class: 'divide-y divide-line overflow-hidden rounded-panel border border-line bg-field'
                                },
                                For({
                                    get each() { return games(); },
                                    key: (game) => game.game,
                                    children: (game) => h('li',
                                        {
                                            class: 'flex flex-col gap-2 px-4 py-3',
                                            'data-system-figure': () => game().game
                                        },
                                        h('div', { class: 'flex flex-wrap items-center justify-between gap-2' },
                                            h('span', { class: 'text-ui-md font-semibold text-text' },
                                                () => game().name
                                            ),
                                            Show({
                                                get when() { return !game().on; },
                                                children: () => Badge({
                                                    get text() { return locale.t('admin.systemPage.off'); },
                                                    tone: 'neutral'
                                                })
                                            })
                                        ),
                                        h('p', { class: 'tabular-nums text-ui-sm text-text' },
                                            () =>
                                            {
                                                const gameNow = game();
                                                return locale.t(
                                                    'admin.systemPage.gameFigures',
                                                    {
                                                        seated: gameNow.seated,
                                                        playing: gameNow.playing,
                                                        live: gameNow.live,
                                                        today: gameNow.today
                                                    }
                                                );
                                            }
                                        ),
                                        h('p',
                                            {
                                                class: 'flex flex-wrap items-center gap-x-2 gap-y-1 text-ui-xs text-muted',
                                                'data-system-strategy': true
                                            },
                                            Show({
                                                get when() { return game().played; },
                                                fallback: () => h('span', {},
                                                    () => locale.t('admin.systemPage.noStrategy')
                                                ),
                                                children: () => [
                                                    h('span', {}, () => locale.t('admin.systemPage.strategy')),
                                                    h('code', { class: 'font-mono text-text', dir: 'ltr' },
                                                        () => game().agent
                                                    ),
                                                    h('span', { class: 'tabular-nums' }, () => game().version),
                                                    h('span', {}, '· ', () => game().sees)
                                                ]
                                            })
                                        )
                                    )
                                })
                            )
                        })
                    ),
                    h('div', { class: 'flex flex-col gap-2', 'data-system-ai': true },
                        h('div', { class: 'flex flex-col gap-1' },
                            h('h3', { class: 'text-ui-lg font-semibold text-text' },
                                () => locale.t('admin.systemPage.ai')
                            ),
                            h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('admin.systemPage.aiLead'))
                        ),
                        h('dl', { class: 'grid grid-cols-2 gap-3 @2xl:grid-cols-4' },
                            For({
                                get each() { return aiTiles(); },
                                key: (tile) => tile.id,
                                children: (tile) => h('div',
                                    {
                                        class: 'flex flex-col gap-1 rounded-panel border border-line bg-field p-4',
                                        'data-system-ai-figure': () => tile().id
                                    },
                                    h('dt', { class: 'text-ui-xs text-muted' }, () => tile().label),
                                    h('dd', { class: 'tally text-ui-xl font-semibold text-text' }, () => tile().value)
                                )
                            })
                        )
                    ),
                    h('div', { class: 'flex flex-col gap-2', 'data-system-errors': true },
                        h('h3', { class: 'text-ui-lg font-semibold text-text' },
                            () => locale.t('admin.systemPage.errors')
                        ),
                        Show({
                            get when() { return clean(); },
                            children: () => AdminEmpty({
                                icon: 'check-circle',
                                get title() { return locale.t('admin.systemPage.errorsEmpty'); }
                            })
                        }),
                        Show({
                            get when() { return erred(); },
                            children: () => h('ul',
                                {
                                    class: 'divide-y divide-line overflow-hidden rounded-panel border border-line bg-field'
                                },
                                For({
                                    get each() { return errors(); },
                                    key: (row) => row.key,
                                    children: (row) => h('li', { class: 'flex flex-col gap-1 px-4 py-3', 'data-system-error': true },
                                        h('p', { class: 'text-ui-xs text-muted' },
                                            h('span', { class: 'font-semibold text-text' }, () => row().name),
                                            ' · ',
                                            When({ get at() { return row().at; } })
                                        ),
                                        h('p', { class: 'text-ui-sm text-text [overflow-wrap:anywhere]', dir: 'ltr' },
                                            () => row().message
                                        )
                                    )
                                })
                            )
                        })
                    )
                )
            })
        );
    });
}
