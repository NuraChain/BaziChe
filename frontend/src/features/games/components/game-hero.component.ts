import { createMemo, h, Show, For, componentScope } from 'azerothjs';

import type { Game } from '../../../shared/data/games.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { useCatalogue } from '../stores/catalogue.store.ts';
import { useLobby } from '../stores/lobby.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Button from '../../../shared/ui/button.component.ts';
import Chip from '../../../shared/ui/chip.component.ts';
import GameArt from './game-art.component.ts';
import LiveStats from './live-stats.component.ts';
import SeatCount from './seat-count.component.ts';

export default function GameHero(props: { game: Game; onQuickPlay: () => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const catalogue = useCatalogue();
        const lobby = useLobby();
        const known = createMemo(() => !catalogue.loading());
        const playable = createMemo(() => known() && catalogue.playable(props.game.id));
        const shutLead = createMemo(() => locale.t(catalogue.status(props.game.id) === 'disabled' ? 'games.pausedLead' : 'games.soonLead'));
        const rules = createMemo(() => catalogue.rules(props.game.id));
        const pairable = createMemo(() => rules().partners === 'optional');
        const name = createMemo(() => locale.t(props.game.nameKey));
        const finding = createMemo(() => lobby.finding().includes(props.game.id));

        return h('section',
            {
                class: 'hero-surface overflow-hidden rounded-hero',
                'aria-labelledby': 'game-title',
                'data-game-color': () => props.game.id
            },
            h('div', { class: 'grid @3xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] @3xl:items-center' },
                h('div', { class: 'p-3 pb-0 @3xl:order-2 @3xl:p-5' },
                    GameArt({
                        get game() { return props.game.id; },
                        priority: true,
                        class: 'rounded-panel border border-line shadow-2'
                    })
                ),
                h('div', { class: 'flex min-w-0 flex-col gap-4 p-5 @xl:p-7' },
                    h('div', { class: 'flex flex-wrap items-center gap-2' },
                        Chip({
                            get icon() { return props.game.category === 'cards' ? 'cards' : 'dice'; },
                            children: () => locale.t(props.game.categoryKey)
                        }),
                        Chip({ icon: 'people', children: () => SeatCount({ get game() { return props.game; } }) }),
                        Show({
                            get when() { return rules().partners === 'required'; },
                            children: () => Chip({ icon: 'versus', children: () => locale.t('games.partners.required') })
                        }),
                        Show({
                            get when() { return pairable(); },
                            children: () => Chip({ icon: 'versus', children: () => locale.t('games.partners.optional') })
                        }),
                        Show({
                            get when() { return rules().stakes === 'play-money'; },
                            children: () => Chip({ icon: 'coins', tone: 'accent', children: () => locale.t('games.stakes.playMoney') })
                        })
                    ),
                    h('div', {},
                        h('h1', { id: 'game-title', class: 'title text-ui-3xl @xl:text-ui-4xl' }, () => name()),
                        h('p', { class: 'mt-2 max-w-[48ch] text-ui-md text-muted' },
                            () => locale.t(props.game.blurbKey)
                        )
                    ),
                    LiveStats({ get game() { return props.game.id; } }),
                    h('span', { class: 'sr-only', role: 'status' }, () => finding() ? locale.t('quickMatch.busy') : ''),
                    Show({
                        get when() { return known(); },
                        children: () => Show({
                            get when() { return playable(); },
                            fallback: () => h('p',
                                {
                                    class: 'flex items-start gap-2 rounded-tile border border-line bg-void/40 p-3 text-ui-sm text-muted'
                                },
                                Icon({ name: 'clock', get size() { return 16; }, class: 'mt-0.5 shrink-0 text-muted' }),
                                h('span', {}, () => shutLead())
                            ),
                            children: () => h('div', { class: 'hidden flex-wrap gap-3 sm:flex' },
                                h('span', { class: 'glow-cta flex rounded-control' },
                                    Button({
                                        variant: 'primary',
                                        size: 'lg',
                                        leading: 'play',
                                        icon: 'forward',
                                        class: 'whitespace-nowrap',
                                        get loading() { return finding(); },
                                        onClick: () => props.onQuickPlay(),
                                        children: () => locale.t('app.nav.quickPlay')
                                    })
                                ),
                                Button({
                                    variant: 'outline',
                                    size: 'lg',
                                    leading: 'add',
                                    class: 'whitespace-nowrap',
                                    get to() { return `/app/games/${ props.game.slug }/create`; },
                                    children: () => locale.t('games.create')
                                }),
                                Button({
                                    variant: 'outline',
                                    size: 'lg',
                                    leading: 'bag',
                                    class: 'whitespace-nowrap',
                                    get to() { return `/app/shop?for=${ props.game.id }`; },
                                    children: () => locale.t('app.nav.shop')
                                })
                            )
                        })
                    }),
                    h('ul', { class: 'flex flex-wrap gap-2', 'aria-label': () => locale.t('game.modes') },
                        For({
                            get each() { return [...rules().modes]; },
                            key: (mode) => mode,
                            children: (mode) => h('li',
                                {
                                    class: 'flex items-center gap-2 whitespace-nowrap rounded-full border border-line bg-void/40 px-3 py-1.5 text-ui-xs text-muted'
                                },
                                Icon({
                                    get name() { return mode() === 'live' ? 'zap' : 'clock'; },
                                    get size() { return 13; },
                                    get class() { return mode() === 'live' ? 'text-live' : ''; }
                                }),
                                h('span', { class: 'font-semibold text-text' },
                                    () => locale.t(mode() === 'live' ? 'games.mode.live' : 'games.mode.turns')
                                ),
                                h('span', { class: 'hidden @xl:inline @3xl:hidden @6xl:inline' },
                                    () => locale.t(mode() === 'live' ? 'games.mode.liveHint' : 'games.mode.turnsHint')
                                )
                            )
                        })
                    )
                )
            )
        );
    });
}
