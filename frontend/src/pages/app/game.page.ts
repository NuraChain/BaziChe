import { untrack, useHead, useParams, createMemo, onMount, Show, h, For, componentScope } from 'azerothjs';

import Page from '../../shared/ui/page.component.ts';
import GameHero from '../../components/games/game-hero.component.ts';
import LazyGameLooks from '../../components/games/lazy-game-looks.component.ts';
import Leaderboard from '../../components/games/leaderboard.component.ts';
import PersonRecord from '../../features/social/components/person-record.component.ts';
import WatchableList from '../../components/games/watchable-list.component.ts';
import Button from '../../shared/ui/button.component.ts';
import EmptyState from '../../shared/ui/empty-state.component.ts';
import IconButton from '../../shared/ui/icon-button.component.ts';
import SectionHeading from '../../shared/ui/section-heading.component.ts';
import Icon from '../../shared/icons/icon.component.ts';
import type { GameId } from '../../data/games.ts';
import type { MessageKey } from '../../locales/en.ts';
import { useAccount } from '../../features/account/stores/account.store.ts';
import { useCatalogue } from '../../stores/catalogue.store.ts';
import { useLobby } from '../../stores/lobby.store.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import { useShell } from '../../stores/shell.store.ts';
import { findGame } from '../../lib/find-game.ts';
import { openRules } from '../../lib/rules-sheet.ts';

const RULE_CARDS: Record<GameId, MessageKey[]> = {
    hokm: ['game.rules.hokm.1', 'game.rules.hokm.2', 'game.rules.hokm.3'],
    poker: ['game.rules.poker.1', 'game.rules.poker.2', 'game.rules.poker.3'],
    backgammon: ['game.rules.backgammon.1', 'game.rules.backgammon.2', 'game.rules.backgammon.3'],
    ludo: ['game.rules.ludo.1', 'game.rules.ludo.2', 'game.rules.ludo.3', 'game.rules.ludo.4'],
    chess: ['game.rules.chess.1', 'game.rules.chess.2', 'game.rules.chess.3']
};

export default function GamePage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const catalogue = useCatalogue();
        const account = useAccount();
        const lobby = useLobby();
        const shell = useShell();
        const params = useParams();

        /** Read once: a page that is being left still sees the address it is going to. */
        const slug = untrack(() => params().slug ?? '');
        const game = createMemo(() => catalogue.bySlug(slug) ?? null);
        const me = createMemo(() => account.user()?.handle ?? '');
        const name = createMemo(() =>
        {
            const gameNow = game();
            return gameNow === null ? locale.t('game.notFound') : locale.t(gameNow.nameKey);
        });
        useHead({ title: () => name() });
        onMount(() => {
            return shell.claimTitle(() => name());
        });
        const rules = createMemo(() =>
        {
            const gameNow = game();
            return gameNow === null ? null : catalogue.rules(gameNow.id);
        });
        const ruleKeys = createMemo(() =>
        {
            const gameNow = game();
            return gameNow === null ? [] : RULE_CARDS[gameNow.id];
        });
        const finding = createMemo(() =>
        {
            const gameNow = game();
            return gameNow !== null && lobby.finding().includes(gameNow.id);
        });
        const playable = createMemo(() =>
        {
            const gameNow = game();
            return gameNow !== null && catalogue.playable(gameNow.id);
        });
        const playMoney = createMemo(() =>
        {
            const rulesNow = rules();
            return rulesNow !== null && rulesNow.stakes === 'play-money';
        });
        const quickPlay = () =>
        {
            if (game() !== null)
            {
                findGame(game()!.id);
            }
        };

        return Page({
            get label() { return name(); },
            children: () => Show({
                get when() { return game() !== null; },
                fallback: () => EmptyState({
                    icon: 'games',
                    heading: true,
                    get title() { return locale.t('game.notFound'); },
                    get action() { return locale.t('app.nav.games'); },
                    to: '/app/games',
                    class: 'py-12'
                }),
                children: () => h('div', { class: 'flex flex-col gap-6' },
                    GameHero({ get game() { return game()!; }, get onQuickPlay() { return quickPlay; } }),
                    h('div', { class: 'grid gap-6 @4xl:grid-cols-[minmax(0,1fr)_22rem]' },
                        h('div', { class: 'flex min-w-0 flex-col gap-6' },
                            h('section', { 'aria-labelledby': 'game-about' },
                                SectionHeading({ id: 'game-about', get title() { return locale.t('game.about'); } }),
                                h('ol', { class: 'flex flex-col gap-2' },
                                    For({
                                        get each() { return ruleKeys(); },
                                        key: (key) => key,
                                        children: (key, index) => h('li',
                                            {
                                                class: 'flex items-start gap-3 rounded-tile border border-line bg-field p-3 text-ui-base leading-snug text-text'
                                            },
                                            h('span',
                                                {
                                                    class: 'tally flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent/15 text-ui-sm font-bold text-accent'
                                                },
                                                () => locale.n(index() + 1)
                                            ),
                                            h('span', { class: 'pt-1' }, () => locale.t(key()))
                                        )
                                    })
                                ),
                                Button({
                                    variant: 'outline',
                                    size: 'sm',
                                    leading: 'info',
                                    class: 'mt-3 self-start',
                                    onClick: () => void openRules(game()!.id),
                                    children: () => locale.t('rules.open')
                                })
                            ),
                            LazyGameLooks({ get game() { return game()!.id; } }),
                            WatchableList({ get game() { return game()!.id; } }),
                            Leaderboard({ get game() { return game()!.id; }, seeAll: true })
                        ),
                        h('aside', { class: 'flex flex-col gap-6' },
                            Show({
                                get when() { return me() !== ''; },
                                children: () => PersonRecord({
                                    get handle() { return me(); },
                                    mine: true,
                                    show: ['record', 'achievements'],
                                    get game() { return game()!.id; }
                                })
                            }),
                            Show({
                                get when() { return playMoney(); },
                                children: () => h('p',
                                    {
                                        class: 'flex items-start gap-2 rounded-tile border border-line bg-field p-3 text-ui-sm text-muted'
                                    },
                                    Icon({
                                        name: 'coins',
                                        get size() { return 16; },
                                        class: 'mt-0.5 shrink-0 text-accent'
                                    }),
                                    h('span', {}, () => locale.t('games.stakes.playMoneyHint'))
                                )
                            })
                        )
                    ),
                    Show({
                        get when() { return playable(); },
                        children: () => h('div',
                            {
                                class: 'bleed-pad fixed inset-x-0 bottom-(--nav-room) z-nav flex gap-2 border-t border-line bg-void/92 py-3 backdrop-blur-md sm:hidden'
                            },
                            Button({
                                variant: 'primary',
                                size: 'lg',
                                leading: 'play',
                                class: 'flex-1',
                                get loading() { return finding(); },
                                get onClick() { return quickPlay; },
                                children: () => locale.t('app.nav.quickPlay')
                            }),
                            IconButton({
                                icon: 'add',
                                get label() { return locale.t('games.create'); },
                                variant: 'outline',
                                size: 'lg',
                                get to() { return `/app/games/${ game()!.slug }/create`; }
                            }),
                            IconButton({
                                icon: 'bag',
                                get label() { return locale.t('app.nav.shop'); },
                                variant: 'outline',
                                size: 'lg',
                                get to() { return `/app/shop?for=${ game()!.id }`; }
                            })
                        )
                    })
                )
            })
        });
    });
}
