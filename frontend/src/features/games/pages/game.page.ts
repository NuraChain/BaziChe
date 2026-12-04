import { untrack, useHead, useParams, createMemo, createSignal, onMount, Show, h, componentScope } from 'azerothjs';

import Page from '../../../shared/ui/page.ts';
import GameHero from '../components/game-hero.component.ts';
import LazyGameLooks from '../components/lazy-game-looks.component.ts';
import PersonRecord from '../../social/components/person-record.component.ts';
import WatchableList from '../components/watchable-list.component.ts';
import Button from '../../../shared/ui/button.ts';
import EmptyState from '../../../shared/ui/empty-state.ts';
import IconButton from '../../../shared/ui/icon-button.ts';
import Tabs from '../../../shared/ui/tabs.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { useAccount } from '../../account/stores/account.store.ts';
import { useCatalogue } from '../stores/catalogue.store.ts';
import { useLobby } from '../stores/lobby.store.ts';
import { useRecord } from '../stores/record.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useShell } from '../../../shared/stores/shell.store.ts';
import { findGame } from '../lib/find-game.ts';
import { openRules } from '../lib/rules-sheet.ts';

type GameTab = 'looks' | 'record' | 'achievements';

export default function GamePage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const catalogue = useCatalogue();
        const account = useAccount();
        const lobby = useLobby();
        const record = useRecord();
        const shell = useShell();
        const params = useParams();

        /** Read once: a page that is being left still sees the address it is going to. */
        const slug = untrack(() => params().slug ?? '');
        const game = createMemo(() => catalogue.bySlug(slug) ?? null);
        const me = createMemo(() => account.user()?.handle ?? '');
        const [tab, setTab] = createSignal<GameTab>('looks');
        /** What this player has earned in this game, shown on the Achievements tab. */
        const earned = createMemo(() => (record.record()?.achievements.scopes ?? [])
            .filter((one) => one.game === game()?.id)
            .reduce((total, one) => total + one.earned, 0));
        /** Looks for everyone; a record and achievements only for someone signed in. */
        const tabs = createMemo(() => [
            { id: 'looks', label: locale.t('game.tab.looks') },
            ...me() === ''
                ? []
                : [
                    { id: 'record', label: locale.t('record.title') },
                    { id: 'achievements', label: locale.t('achievements.title'), count: earned() }
                ]
        ]);
        const name = createMemo(() =>
        {
            const gameNow = game();
            return gameNow === null ? locale.t('game.notFound') : locale.t(gameNow.nameKey);
        });
        useHead({ title: () => name() });
        onMount(() => {
            return shell.claimTitle(() => name());
        });
        // The full rules sit in the top bar, an icon beside the close button.
        onMount(() => shell.claimActions(() => Show({
            get when() { return game() !== null; },
            children: () => IconButton({
                icon: 'info',
                get label() { return locale.t('rules.open'); },
                variant: 'ghost',
                onClick: () => void openRules(game()!.id)
            })
        })));
        const rules = createMemo(() =>
        {
            const gameNow = game();
            return gameNow === null ? null : catalogue.rules(gameNow.id);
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
                            h('div', { class: 'flex flex-col gap-4' },
                                Tabs({
                                    get label() { return name(); },
                                    get value() { return tab(); },
                                    onChange: (id) => setTab.set(id as GameTab),
                                    get items() { return tabs(); }
                                }),
                                Show({
                                    get when() { return tab() === 'looks'; },
                                    children: () => LazyGameLooks({ get game() { return game()!.id; } })
                                }),
                                // Held open on every tab, Looks included: the Achievements tab's count reads from it.
                                Show({
                                    get when() { return me() !== ''; },
                                    children: () => PersonRecord({
                                        get handle() { return me(); },
                                        mine: true,
                                        untitled: true,
                                        get show() { const tabNow = tab(); return tabNow === 'looks' ? [] : [tabNow]; },
                                        get game() { return game()!.id; }
                                    })
                                })
                            ),
                            WatchableList({ get game() { return game()!.id; } })
                        ),
                        h('aside', { class: 'flex flex-col gap-6' },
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
