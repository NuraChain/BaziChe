import LoadMore from '../../../shared/ui/load-more.component.ts';
import { createResource, createMemo, createSignal, createEffect, h, Show, For, componentScope } from 'azerothjs';

import Panel from '../../../shared/ui/panel.component.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import SectionHeading from '../../../shared/ui/section-heading.component.ts';
import Segmented from '../../../shared/ui/segmented.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import type { Standing } from '../../../shared/api/api.ts';
import { client } from '../../../shared/api/api.ts';
import { plateOf } from '../../../engine/looks/plates.ts';
import { useAddress } from '../../../shared/lib/page-param.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { aboutPerson } from '../../social/lib/person-menu.ts';
import { useAccount } from '../../account/stores/account.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { GameId } from '../../../shared/data/games.ts';
import type { LeaderboardWindow } from '../../../shared/api/api.ts';

const WINDOWS: { id: LeaderboardWindow; key: 'board.season' | 'board.today' | 'board.month' | 'board.year' | 'board.all' }[] = [
    { id: 'season', key: 'board.season' },
    { id: 'today', key: 'board.today' },
    { id: 'month', key: 'board.month' },
    { id: 'year', key: 'board.year' },
    { id: 'all', key: 'board.all' }
];

export default function Leaderboard(props: { game: GameId; titled?: boolean; seeAll?: boolean })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const account = useAccount();
        const address = useAddress();
        const window = createMemo(() => WINDOWS.find((one) => one.id === address.text('window'))?.id ?? 'month');
        const board = createResource(
            () => ({ game: props.game, window: window() }),
            (asked) => client.catalogue.leaderboard({ params: { game: asked.game }, query: { window: asked.window } }),
            { name: 'catalogue.leaderboard' }
        );
        const [extra, setExtra] = createSignal([] as Standing[]);
        const [cursor, setCursor] = createSignal(undefined as number | undefined);
        const [paging, setPaging] = createSignal(false);
        const [pageFailed, setPageFailed] = createSignal(false);
        createEffect(() => {
            void props.game;
            void window();

            setExtra.set([]);
            setCursor.set(undefined);
            setPageFailed.set(false);
        });
        const standings = createMemo(() => [...(board.data()?.standings ?? []), ...extra()]);
        const nextFrom = createMemo(() => extra().length === 0 ? board.data()?.cursor : cursor());
        const more = async () =>
        {
            const from = nextFrom();

            if (from === undefined || paging())
            {
                return;
            }

            setPaging.set(true);
            setPageFailed.set(false);

            try
            {
                const page = await client.catalogue.leaderboard({
                    params: { game: props.game },
                    query: { window: window(), after: String(from) }
                });

                setExtra.set([...extra(), ...page.standings]);
                setCursor.set(page.cursor);
            }
            catch
            {
                setPageFailed.set(true);
            }
            finally
            {
                setPaging.set(false);
            }
        };
        const showing = createMemo(() => board.data()?.window ?? window());
        const failed = createMemo(() => board.error() !== null && standings().length === 0);
        const waiting = createMemo(() => board.loading() && standings().length === 0);
        const refused = createMemo(() => !board.loading() && failed());
        const quiet = createMemo(() => !board.loading() && !failed() && standings().length === 0);
        const ranked = createMemo(() => standings().length > 0);
        const season = createMemo(() => showing() === 'season' ? board.data()?.season ?? null : null);
        const betweenSeasons = createMemo(() => showing() === 'season' && board.data() !== undefined && season() === null);
        const seasonLeft = createMemo(() =>
        {
            const seasonNow = season();
            return seasonNow === null
                ? 0
                : Math.max(0, Math.ceil((Date.parse(seasonNow.endsAt) - runtime().clock.now()) / 86_400_000));
        });
        const seasonTitle = createMemo(() => { const seasonNow = season(); return seasonNow === null
            ? ''
            : seasonNow.name === '' ? locale.t('board.seasonNumber', { number: locale.n(seasonNow.number) }) : locale.t('board.seasonNamed', { number: locale.n(seasonNow.number), name: seasonNow.name }); });
        const empty = createMemo(() => locale.t(betweenSeasons() ? 'board.seasonNone' : showing() === 'all' ? 'board.empty' : 'board.emptyWindow'));
        const nameOf = (row: { handle: string; person: { displayName: string } }) =>
            row.person.displayName === '' ? row.handle : locale.text(row.person.displayName);

        return h('section', { 'aria-labelledby': 'game-board' },
            Show({
                get when() { return props.titled !== false; },
                children: () => SectionHeading({
                    id: 'game-board',
                    get title() { return locale.t('board.title'); },
                    ...props.seeAll === true
                        ? { more: locale.t('common.seeAll'), to: `/app/leaderboard?game=${ props.game }` }
                        : {}
                })
            }),
            h('div', { class: 'mb-3' },
                Segmented({
                    block: true,
                    get label() { return locale.t('board.window'); },
                    get value() { return window(); },
                    get items() { return WINDOWS.map((one) => ({ id: one.id, label: locale.t(one.key) })); },
                    onChange: (id) => address.write({ window: id === 'month' ? '' : id })
                })
            ),
            Show({
                get when() { return season() !== null; },
                children: () => h('p',
                    {
                        class: 'mb-3 flex flex-wrap items-center justify-between gap-2 rounded-tile bg-accent/10 px-3 py-2 text-ui-sm',
                        'data-season': true
                    },
                    h('span', { class: 'font-semibold text-text', dir: 'auto' }, () => seasonTitle()),
                    h('span', { class: 'text-ui-xs text-muted' }, () => locale.plural('board.seasonLeft', seasonLeft()))
                )
            }),
            Show({ get when() { return waiting(); }, children: () => Skeleton({ class: 'h-32 w-full rounded-panel' }) }),
            Show({
                get when() { return refused(); },
                children: () => ErrorState({
                    compact: true,
                    get title() { return locale.t('board.failed'); },
                    get error() { return board.error(); },
                    onRetry: () => void board.refetch(),
                    class: 'rounded-panel border border-line bg-field px-4'
                })
            }),
            Show({
                get when() { return quiet(); },
                children: () => Panel({ class: 'text-ui-sm text-muted', children: () => empty() })
            }),
            Show({
                get when() { return ranked(); },
                children: () => Panel({
                    pad: 'none',
                    class: 'px-2 py-1',
                    children: () => [
                        h('ol', { class: 'flex flex-col' },
                            For({
                                get each() { return standings(); },
                                key: (row) => row.handle,
                                children: (row) => h('li',
                                    {
                                        class: () => [
                                            'border-b border-line last:border-b-0',
                                            row().handle === account.user()?.handle
                                                ? '-mx-2 rounded-tile bg-accent/8 px-2'
                                                : ''
                                        ].join(' ')
                                    },
                                    h('button',
                                        {
                                            type: 'button',
                                            class: 'group flex min-h-14 w-full cursor-pointer items-center gap-3 px-2 py-2 text-start',
                                            'aria-haspopup': 'dialog',
                                            onClick: () => aboutPerson(row().handle)
                                        },
                                        h('span',
                                            {
                                                class: () =>
                                                {
                                                    const rowNow = row();
                                                    return [
                                                        'tally flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ui-sm font-bold',
                                                        rowNow.rank === 1
                                                            ? 'bg-gold/15 text-gold'
                                                            : rowNow.rank <= 3 ? 'bg-raised text-text' : 'text-faint'
                                                    ].join(' ');
                                                }
                                            },
                                            () => locale.n(row().rank)
                                        ),
                                        Avatar({
                                            get person()
                                            {
                                                const rowNow = row();
                                                return ({ displayName: rowNow.person.displayName, hue: rowNow.person.hue, deco: rowNow.person.deco });
                                            },
                                            size: 'sm'
                                        }),
                                        h('span', { class: 'flex min-w-0 flex-1 flex-col gap-0.5' },
                                            h('span', { class: 'flex min-w-0 items-center gap-1.5' },
                                                h('span',
                                                    {
                                                        class: 'truncate text-ui-sm font-semibold text-text transition-colors group-hover:text-accent',
                                                        dir: 'auto',
                                                        'data-plate': () => plateOf(row().person.nameplate) ?? undefined
                                                    },
                                                    () => nameOf(row())
                                                ),
                                                h('span',
                                                    {
                                                        class: () => [
                                                            'shrink-0 rounded-full bg-accent/15 px-1.5 text-ui-2xs font-semibold text-accent',
                                                            row().handle === account.user()?.handle ? '' : 'hidden'
                                                        ].join(' ')
                                                    },
                                                    () => locale.t('common.you')
                                                )
                                            ),
                                            h('span', { class: 'truncate text-ui-xs text-muted' },
                                                () =>
                                                {
                                                    const rowNow = row();
                                                    return locale.t(
                                                        'board.line',
                                                        {
                                                            played: locale.plural('board.played', rowNow.played),
                                                            rating: locale.n(rowNow.rating)
                                                        }
                                                    );
                                                }
                                            )
                                        ),
                                        h('span', { class: 'shrink-0 text-ui-sm font-bold text-text' },
                                            () => locale.t('board.xp', { xp: locale.n(row().xp) })
                                        )
                                    )
                                )
                            })
                        ),
                        Show({
                            get when() { return pageFailed(); },
                            children: () => h('p', { class: 'mt-2 text-center text-ui-xs text-danger' },
                                () => locale.t('board.moreFailed')
                            )
                        }),
                        Show({
                            get when() { return nextFrom() !== undefined; },
                            children: () => LoadMore({
                                get label() { return locale.t('board.more'); },
                                get loading() { return paging(); },
                                onMore: () => void more()
                            })
                        })
                    ]
                })
            })
        );
    });
}
