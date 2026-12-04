import { useHead, useNavigate, createMemo, h, Show, componentScope } from 'azerothjs';

import ChoiceCards from '../../../shared/ui/choice-cards.ts';
import Page from '../../../shared/ui/page.ts';
import PageHeader from '../../../shared/ui/page-header.ts';
import IconButton from '../../../shared/ui/icon-button.ts';
import { leave, useShell } from '../../../shared/stores/shell.store.ts';
import { gameIcon } from '../components/art.ts';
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
        const choices = createMemo(() => games().map((game) => ({
            id: game.id,
            label: locale.t(game.nameKey),
            picture: gameIcon(game.id)
        })));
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
                        ChoiceCards({
                            get items() { return choices(); },
                            get value() { return chosen() ?? ''; },
                            get label() { return locale.t('leaderboard.pick'); },
                            onChange: (id) => address.write({ game: id })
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
