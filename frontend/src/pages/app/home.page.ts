import { useHead, createMemo, onMount, h, Show, For, componentScope } from 'azerothjs';

import type { MatchHistoryEntry } from '../../shared/api/api.ts';
import Page from '../../shared/ui/page.component.ts';
import BrandLogo from '../../shared/ui/brand-logo.component.ts';
import BrandMark from '../../shared/ui/brand-mark.component.ts';
import GameTile from '../../components/games/game-tile.component.ts';
import TableRow from '../../components/games/table-row.component.ts';
import Avatar from '../../shared/ui/avatar.component.ts';
import Button from '../../shared/ui/button.component.ts';
import ErrorState from '../../shared/ui/error-state.component.ts';
import IconButton from '../../shared/ui/icon-button.component.ts';
import SectionHeading from '../../shared/ui/section-heading.component.ts';
import Skeleton from '../../shared/ui/skeleton.component.ts';
import type { Game, GameId } from '../../data/games.ts';
import type { Person } from '../../data/person.ts';
import Icon from '../../shared/icons/icon.component.ts';
import type { IconName } from '../../shared/icons/registry.ts';
import { findGame } from '../../lib/find-game.ts';
import { aboutPerson } from '../../features/social/lib/person-menu.ts';
import { useCatalogue } from '../../stores/catalogue.store.ts';
import { useConnection } from '../../shared/api/connection.store.ts';
import { useDevice } from '../../stores/device.store.ts';
import { useLobby } from '../../stores/lobby.store.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import { useNotifications } from '../../features/notifications/stores/notifications.store.ts';
import { usePeople } from '../../features/social/stores/people.store.ts';
import { usePresence } from '../../features/social/stores/presence.store.ts';
import { useRecord } from '../../stores/record.store.ts';
import { useSocial } from '../../features/social/stores/social.store.ts';

const RESULT_ICON: Record<MatchHistoryEntry['result'], IconName> = {
    won: 'trophy',
    drawn: 'equal',
    lost: 'dice',
    abandoned: 'sign-out',
    void: 'undo'
};

const RESULT_TINT: Record<MatchHistoryEntry['result'], string> = {
    won: 'bg-win/15 text-win',
    drawn: 'bg-gold/12 text-gold',
    lost: 'bg-accent/12 text-accent',
    abandoned: 'bg-danger/12 text-danger',
    void: 'bg-raised text-muted'
};

export default function HomePage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const catalogue = useCatalogue();
        const lobby = useLobby();
        const presence = usePresence();
        const people = usePeople();
        const social = useSocial();
        const record = useRecord();
        const device = useDevice();
        const notifications = useNotifications();
        const connection = useConnection();

        useHead({ title: () => locale.t('app.nav.home') });
        const totals = createMemo(() => catalogue.totals());
        const games = createMemo(() => [...catalogue.games].sort((a: Game, b: Game) =>
            Number(catalogue.playable(b.id)) - Number(catalogue.playable(a.id))));
        const seated = createMemo(() => lobby.seated());
        const sitting = createMemo(() => seated().length > 0);
        const recent = createMemo(() => record.history().slice(0, 4));
        const played = createMemo(() => recent().length > 0);
        const history = createMemo(() => record.historyReading());
        const recalling = createMemo(() => history() === 'reading' && !played());
        const forgotten = createMemo(() => history() === 'failed' && !played());
        const unplayed = createMemo(() => history() === 'read' && !played());
        const counted = createMemo(() => catalogue.counted());
        const friends = createMemo(() => presence.online(social.friends())
            .map((id) => people.byHandle(id))
            .filter((person): person is Person => person !== null));
        const around = createMemo(() => friends().length > 0);
        const graph = createMemo(() => social.reading('graph'));
        const cut = createMemo(() => connection.state() === 'unreached' || connection.state() === 'offline');
        const heard = createMemo(() => social.friends().length === 0 || presence.ready());
        const waiting = createMemo(() =>
        {
            const graphNow = graph();
            return graphNow === 'reading' || (graphNow === 'read' && !heard() && !cut());
        });
        const refused = createMemo(() => graph() === 'failed');
        const blind = createMemo(() => graph() === 'read' && !heard() && cut());
        const quiet = createMemo(() => graph() === 'read' && heard() && !around());
        const panelShown = createMemo(() => device.posture() === 'sidebar' && device.social());
        const finding = createMemo(() => lobby.finding().includes(catalogue.featured()));
        const said = (row: MatchHistoryEntry) =>
            locale.t(`home.recent.${ row.result }`, { game: locale.t(catalogue.byId(row.game as GameId).nameKey) });

        const moved = (row: MatchHistoryEntry) =>
            row.ratingAfter === undefined || row.ratingBefore === undefined || row.ratingAfter === row.ratingBefore
                ? null
                : row.ratingAfter - row.ratingBefore;
        onMount(() => {
            if (record.history().length === 0)
            {
                void record.more();
            }
        });

        return Page({
            get label() { return locale.t('app.nav.home'); },
            onRefresh: () =>
            {
                presence.refresh();
                catalogue.refresh();
            },
            children: () => h('div', { class: 'flex flex-col gap-8' },
                Show({
                    get when() { return device.posture() === 'phone'; },
                    children: () => h('div', { class: '-mb-4 flex items-center gap-1.5' },
                        h('span', { class: 'flex min-w-0 flex-1 items-center gap-2.5' },
                            BrandLogo({ size: 'md' }),
                            BrandMark({ class: 'truncate text-ui-lg text-text' })
                        ),
                        IconButton({
                            icon: 'search',
                            get label() { return locale.t('app.nav.search'); },
                            to: '/app/search'
                        }),
                        IconButton({
                            icon: 'bell',
                            get label() { return locale.t('app.nav.notifications'); },
                            to: '/app/notifications',
                            get count() { return notifications.unread(); }
                        })
                    )
                }),
                h('section',
                    {
                        class: 'hero-surface relative overflow-hidden rounded-hero px-5 py-6 @xl:px-7 @xl:py-7',
                        'aria-labelledby': 'home-hero'
                    },
                    h('div', { class: 'grid gap-6 @5xl:grid-cols-[minmax(0,1fr)_auto] @5xl:items-center' },
                        h('div', { class: 'min-w-0' },
                            h('p', { class: 'text-ui-xs font-semibold text-accent' },
                                () => locale.t('home.hero.eyebrow')
                            ),
                            h('h1', { id: 'home-hero', class: 'title mt-2 text-ui-3xl @xl:text-ui-4xl' },
                                h('span', { class: 'block' }, () => locale.t('home.hero.lead')),
                                h('span', { class: 'block text-accent' }, () => locale.t('home.hero.accent'))
                            ),
                            h('p', { class: 'mt-3 max-w-[30rem] text-ui-md text-muted' },
                                () => locale.t('home.hero.body')
                            ),
                            h('div', { class: 'mt-5 flex flex-col gap-3 @md:flex-row @md:items-center @md:gap-5' },
                                h('span', { class: 'glow-cta flex shrink-0 rounded-control @md:inline-flex' },
                                    Button({
                                        variant: 'primary',
                                        size: 'lg',
                                        leading: 'play',
                                        icon: 'forward',
                                        block: true,
                                        class: 'whitespace-nowrap',
                                        get loading() { return finding(); },
                                        onClick: () => findGame(catalogue.featured()),
                                        children: () => locale.t('app.nav.quickPlay')
                                    })
                                ),
                                h('span', { class: 'sr-only', role: 'status' },
                                    () => finding() ? locale.t('quickMatch.busy') : ''
                                ),
                                h('p',
                                    {
                                        'data-pulse': true,
                                        class: () => [
                                            'flex items-center justify-center gap-2 text-ui-sm text-muted @md:justify-start',
                                            counted() ? '' : 'invisible'
                                        ].join(' '),
                                        'aria-hidden': () => !counted()
                                    },
                                    h('span', { class: 'live-dot h-2 w-2', 'aria-hidden': 'true' }),
                                    h('span', {},
                                        h('span', { class: 'tally' }, () => locale.n(totals().playersOnline)),
                                        ' ',
                                        () => locale.plural('home.hero.pulse', totals().playersOnline)
                                    )
                                )
                            )
                        ),
                        h('ul',
                            {
                                class: 'hidden w-[35rem] grid-cols-5 gap-2.5 @5xl:grid',
                                'aria-label': () => locale.t('app.nav.games')
                            },
                            For({
                                get each() { return games(); },
                                key: (game) => game.id,
                                children: (game) => h('li', { class: 'min-w-0' },
                                    GameTile({ get game() { return game(); } })
                                )
                            })
                        )
                    )
                ),
                Show({
                    get when() { return sitting(); },
                    children: () => h('section', { 'aria-labelledby': 'home-continue' },
                        SectionHeading({
                            id: 'home-continue',
                            get title() { return locale.t('home.continue.heading'); }
                        }),
                        h('ul', { class: 'grid gap-2.5 @2xl:grid-cols-2' },
                            For({
                                get each() { return seated(); },
                                key: (table) => table.id,
                                children: (table) => h('li', { class: 'min-w-0' },
                                    TableRow({ get table() { return table(); } })
                                )
                            })
                        )
                    )
                }),
                h('section', { class: '@5xl:hidden', 'aria-labelledby': 'home-games' },
                    SectionHeading({
                        id: 'home-games',
                        get title() { return locale.t('app.nav.games'); },
                        get more() { return locale.t('common.seeAll'); },
                        to: '/app/games'
                    }),
                    h('ul', { class: 'grid grid-cols-5 gap-1.5' },
                        For({
                            get each() { return games(); },
                            key: (game) => game.id,
                            children: (game) => h('li', { class: 'min-w-0' },
                                GameTile({ get game() { return game(); } })
                            )
                        })
                    )
                ),
                h('section', { 'aria-labelledby': 'home-recent' },
                    SectionHeading({
                        id: 'home-recent',
                        get title() { return locale.t('home.recent.title'); },
                        get more() { return locale.t('common.seeAll'); },
                        to: '/app/me?tab=games'
                    }),
                    Show({
                        get when() { return recalling(); },
                        children: () => h('div',
                            {
                                class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-3.5',
                                'data-reading': true
                            },
                            h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                            Skeleton({ avatar: true, get lines() { return 2; }, class: 'py-2.5' }),
                            Skeleton({ avatar: true, get lines() { return 2; }, class: 'py-2.5' })
                        )
                    }),
                    Show({
                        get when() { return forgotten(); },
                        children: () => ErrorState({
                            compact: true,
                            get error() { return record.historyFailure(); },
                            onRetry: () => void record.more(),
                            class: 'rounded-panel border border-dashed border-line px-4 py-4'
                        })
                    }),
                    Show({
                        get when() { return unplayed(); },
                        children: () => h('div',
                            {
                                class: 'flex items-center gap-3 rounded-panel border border-dashed border-line px-4 py-5'
                            },
                            h('span',
                                {
                                    class: 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/12 text-accent'
                                },
                                Icon({ name: 'history', get size() { return 18; } })
                            ),
                            h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('home.recent.empty'))
                        )
                    }),
                    Show({
                        get when() { return played(); },
                        children: () => h('ul', { class: 'flex flex-col rounded-panel border border-line bg-field px-3.5' },
                            For({
                                get each() { return recent(); },
                                key: (row) => row.id,
                                children: (row) => h('li',
                                    {
                                        class: 'flex min-h-14 items-center gap-3 border-b border-line py-2.5 last:border-b-0'
                                    },
                                    h('span',
                                        {
                                            class: () => [
                                                'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                                                RESULT_TINT[row().result]
                                            ].join(' ')
                                        },
                                        Icon({
                                            get name() { return RESULT_ICON[row().result]; },
                                            get size() { return 16; }
                                        })
                                    ),
                                    h('span', { class: 'flex min-w-0 flex-1 flex-col gap-0.5' },
                                        h('span', { class: 'truncate text-ui-sm text-text' }, () => said(row())),
                                        h('span', { class: 'truncate text-ui-xs text-faint' },
                                            () => locale.relative(Date.parse(row().finishedAt))
                                        )
                                    ),
                                    Show({
                                        get when() { return moved(row()) !== null; },
                                        children: () => h('span',
                                            {
                                                class: () => [
                                                    'tally shrink-0 text-ui-sm font-semibold',
                                                    moved(row())! > 0 ? 'text-win' : 'text-muted'
                                                ].join(' ')
                                            },
                                            () =>
                                            {
                                                const rowNow = row();
                                                return `${ moved(rowNow)! > 0 ? '+' : '' }${ locale.n(moved(rowNow)!) }`;
                                            }
                                        )
                                    })
                                )
                            })
                        )
                    })
                ),
                Show({
                    get when() { return !panelShown(); },
                    children: () => h('section', { 'aria-labelledby': 'home-friends' },
                        SectionHeading({
                            id: 'home-friends',
                            get title() { return locale.t('home.friends.title'); },
                            get more() { return locale.t('common.seeAll'); },
                            to: '/app/friends?tab=online'
                        }),
                        Show({
                            get when() { return waiting(); },
                            children: () => h('div',
                                {
                                    class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-3.5',
                                    'data-reading': true
                                },
                                h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                                Skeleton({ avatar: true, get lines() { return 1; }, class: 'py-3' }),
                                Skeleton({ avatar: true, get lines() { return 1; }, class: 'py-3' })
                            )
                        }),
                        Show({
                            get when() { return refused(); },
                            children: () => ErrorState({
                                compact: true,
                                get error() { return social.failure('graph'); },
                                onRetry: () => void social.refresh(),
                                class: 'rounded-panel border border-dashed border-line px-4 py-4'
                            })
                        }),
                        Show({
                            get when() { return blind(); },
                            children: () => h('p',
                                {
                                    class: 'rounded-panel border border-dashed border-line px-4 py-5 text-ui-sm text-muted'
                                },
                                () => locale.t('shell.friends.unknown')
                            )
                        }),
                        Show({
                            get when() { return quiet(); },
                            children: () => h('p',
                                {
                                    class: 'rounded-panel border border-dashed border-line px-4 py-5 text-ui-sm text-muted'
                                },
                                () => locale.t('shell.friends.empty')
                            )
                        }),
                        Show({
                            get when() { return around(); },
                            children: () => h('ul', { class: 'flex flex-col rounded-panel border border-line bg-field px-3.5' },
                                For({
                                    get each() { return friends(); },
                                    key: (person) => person.id,
                                    children: (person) => h('li', { class: 'border-b border-line last:border-b-0' },
                                        h('button',
                                            {
                                                type: 'button',
                                                class: 'group flex min-h-14 w-full cursor-pointer items-center gap-3 py-2.5 text-start',
                                                'aria-haspopup': 'dialog',
                                                onClick: () => aboutPerson(person().id)
                                            },
                                            Avatar({
                                                get person() { return person(); },
                                                size: 'md',
                                                get presence() { return presence.dot(person().id); }
                                            }),
                                            h('span', { class: 'flex min-w-0 flex-1 flex-col gap-0.5' },
                                                h('span',
                                                    {
                                                        class: 'truncate text-ui-sm font-semibold text-text transition-colors group-hover:text-accent',
                                                        dir: 'auto'
                                                    },
                                                    () => person().displayName
                                                ),
                                                h('span', { class: 'truncate text-ui-xs text-muted' },
                                                    () => presence.dot(person().id) === 'away'
                                                        ? locale.t('common.away')
                                                        : locale.t('common.online')
                                                )
                                            ),
                                            Icon({
                                                name: 'more',
                                                get size() { return 16; },
                                                class: 'shrink-0 text-faint transition-colors group-hover:text-muted'
                                            })
                                        )
                                    )
                                })
                            )
                        })
                    )
                })
            )
        });
    });
}
