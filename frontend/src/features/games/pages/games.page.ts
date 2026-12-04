import { useHead, createMemo, h, componentScope } from 'azerothjs';

import Page from '../../../shared/ui/page.ts';
import PageHeader from '../../../shared/ui/page-header.ts';
import Button from '../../../shared/ui/button.ts';
import GameGrid from '../components/game-grid.component.ts';
import FilterBar, { type FilterItem } from '../../../shared/ui/filter-bar.ts';
import type { GameCategory } from '../../../shared/data/games.ts';
import { useAddress } from '../../../shared/lib/page-param.ts';
import { useCatalogue } from '../stores/catalogue.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

const CATEGORIES: readonly GameCategory[] = ['cards', 'board'];

export default function GamesPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const catalogue = useCatalogue();
        const address = useAddress();

        useHead({ title: () => locale.t('app.nav.games') });
        const filter = createMemo(() => CATEGORIES.find((one) => one === address.text('category')) ?? 'all');
        const games = createMemo(() => catalogue.games.filter((game) => { const filterNow = filter(); return filterNow === 'all' || game.category === filterNow; }));
        const totals = createMemo(() => catalogue.totals());
        const counted = createMemo(() => catalogue.counted());
        const building = createMemo(() => !catalogue.loading() && catalogue.games.some((game) => catalogue.status(game.id) !== 'disabled' && !catalogue.playable(game.id)));
        const pausing = createMemo(() => !catalogue.loading() && catalogue.games.some((game) => catalogue.status(game.id) === 'disabled'));
        /** Only a word on games still being built or paused: the page needs no line of its own under its title. */
        const lead = createMemo(() => [building() ? locale.t('games.leadSoon') : '', pausing() ? locale.t('games.leadPaused') : ''].filter((part) => part !== '').join(' '));

        return Page({
            get label() { return locale.t('app.nav.games'); },
            onRefresh: () => catalogue.refresh(),
            children: () => [
                PageHeader({
                    get title() { return locale.t('app.nav.games'); },
                    get lead() { return lead() === '' ? undefined : lead(); },
                    get actions()
                    {
                        return h('p', { class: 'flex flex-wrap items-center gap-x-3 gap-y-1 text-ui-sm text-muted' },
                            h('span',
                                {
                                    'data-counts': true,
                                    class: () => counted() ? 'contents' : 'invisible contents',
                                    'aria-hidden': () => !counted()
                                },
                                h('span', { class: 'flex items-center gap-2' },
                                    h('span', { class: 'live-dot h-2 w-2', 'aria-hidden': 'true' }),
                                    h('span', {},
                                        h('span', { class: 'tally font-semibold text-text' },
                                            () => locale.n(totals().playersOnline)
                                        ),
                                        ' ',
                                        () => locale.plural('games.live.playingLabel', totals().playersOnline)
                                    )
                                ),
                                h('span', { class: 'h-1 w-1 rounded-full bg-faint', 'aria-hidden': 'true' }),
                                h('span', {},
                                    h('span', { class: 'tally font-semibold text-text' },
                                        () => locale.n(totals().tablesOpen)
                                    ),
                                    ' ',
                                    () => locale.plural('games.live.tablesLabel', totals().tablesOpen)
                                )
                            ),
                            Button({
                                variant: 'outline',
                                size: 'sm',
                                leading: 'watch',
                                to: '/app/watch',
                                children: () => locale.t('watch.page.link')
                            }),
                            Button({
                                variant: 'outline',
                                size: 'sm',
                                leading: 'trophy',
                                to: '/app/leaderboard',
                                children: () => locale.t('app.nav.leaderboard')
                            })
                        );
                    }
                }),
                FilterBar({
                    get label() { return locale.t('games.filter.all'); },
                    class: 'mb-5',
                    get value() { return filter(); },
                    onChange: (id) => address.write({ category: id === 'all' ? '' : id }),
                    get items(): FilterItem[]
                    {
                        return [
                            { id: 'all', label: locale.t('games.filter.all'), count: catalogue.games.length },
                            {
                                id: 'cards',
                                label: locale.t('games.category.cards'),
                                icon: 'cards',
                                count: catalogue.games.filter((game) => game.category === 'cards').length
                            },
                            {
                                id: 'board',
                                label: locale.t('games.category.board'),
                                icon: 'dice',
                                count: catalogue.games.filter((game) => game.category === 'board').length
                            }
                        ];
                    }
                }),
                GameGrid({
                    get games() { return games(); },
                    detailed: true,
                    get label() { return locale.t('app.nav.games'); }
                })
            ]
        });
    });
}
