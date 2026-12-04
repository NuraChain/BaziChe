import { useHead, useNavigate, createMemo, h, Show, For, componentScope } from 'azerothjs';

import Rail from '../../../shared/ui/rail.ts';
import Page from '../../../shared/ui/page.ts';
import PageHeader from '../../../shared/ui/page-header.ts';
import IconButton from '../../../shared/ui/icon-button.ts';
import { leave, useShell } from '../../../shared/stores/shell.store.ts';
import GameIcon from '../components/game-icon.component.ts';
import Leaderboard from '../components/leaderboard.component.ts';
import Skeleton from '../../../shared/ui/skeleton.ts';
import { useAddress } from '../../../shared/lib/page-param.ts';
import { useCatalogue } from '../stores/catalogue.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

export default function LeaderboardPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const catalogue = useCatalogue();
        const { back, replace } = useNavigate();
        const shell = useShell();
        const close = () => leave({ back, replace }, shell.depth(), '/app/games');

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
                    actions: IconButton({
                        icon: 'close',
                        get label() { return locale.t('common.close'); },
                        variant: 'ghost',
                        get onClick() { return close; }
                    }),
                    inline: true,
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
