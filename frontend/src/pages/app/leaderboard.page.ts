import { useHead, createMemo, h, Show, For, componentScope } from 'azerothjs';

import Rail from '../../components/ui/rail.component.ts';
import Page from '../../components/app/page.component.ts';
import PageHeader from '../../components/app/page-header.component.ts';
import GameIcon from '../../components/games/game-icon.component.ts';
import Leaderboard from '../../components/games/leaderboard.component.ts';
import Skeleton from '../../components/ui/skeleton.component.ts';
import { useAddress } from '../../lib/page-param.ts';
import { useCatalogue } from '../../stores/catalogue.store.ts';
import { useLocale } from '../../stores/locale.store.ts';

export default function LeaderboardPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const catalogue = useCatalogue();

        useHead({ title: () => locale.t('app.nav.leaderboard') });

        const address = useAddress();
        const games = createMemo(() => catalogue.games.filter((game) => catalogue.status(game.id) !== 'coming-soon'));
        const chosen = createMemo(() =>
        {
            const gamesNow = games();
            return (gamesNow.find((game) => game.id === address.text('game')) ?? gamesNow[0])?.id ?? null;
        });

        return Page({
            get label() { return locale.t('app.nav.leaderboard'); },
            children: () => h('div', { class: 'flex flex-col gap-6' },
                PageHeader({
                    get title() { return locale.t('app.nav.leaderboard'); },
                    get lead() { return locale.t('leaderboard.lead'); },
                    flush: true
                }),
                Show({
                    get when() { return !catalogue.loading(); },
                    fallback: () => Skeleton({ get lines() { return 3; }, class: 'h-40 w-full' }),
                    children: () => h('div', { class: 'flex flex-col gap-5' },
                        Rail({
                            children: () => h('ul',
                                {
                                    class: 'flex shrink-0 gap-2.5',
                                    role: 'group',
                                    'aria-label': () => locale.t('leaderboard.pick')
                                },
                                For({
                                    get each() { return games(); },
                                    key: (game) => game.id,
                                    children: (game) => h('li', { class: 'shrink-0' },
                                        h('button',
                                            {
                                                type: 'button',
                                                class: () => [
                                                    'flex min-h-14 cursor-pointer items-center gap-3 rounded-tile border px-3 py-2 pe-4 text-start transition-colors duration-150',
                                                    chosen() === game().id
                                                        ? 'border-accent/60 bg-accent/12 text-text'
                                                        : 'border-line bg-field text-muted hover:border-line-strong hover:text-text'
                                                ].join(' '),
                                                'aria-pressed': () => chosen() === game().id,
                                                onClick: () => address.write({ game: game().id })
                                            },
                                            GameIcon({ get game() { return game().id; }, class: 'h-9 w-9' }),
                                            h('span', { class: 'text-ui-md font-semibold' },
                                                () => locale.t(game().nameKey)
                                            )
                                        )
                                    )
                                })
                            )
                        }),
                        Show({
                            get when() { return chosen() !== null; },
                            children: () => Leaderboard({ get game() { return chosen()!; }, get titled() { return false; } })
                        })
                    )
                })
            )
        });
    });
}
