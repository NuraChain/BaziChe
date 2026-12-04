import { onMount, createMemo, Show, h, For, componentScope } from 'azerothjs';

import { playerName } from '../../games/lib/player-name.ts';
import LoadMore from '../../../shared/ui/load-more.ts';
import AchievementFamilyCard from './achievement-family.component.ts';
import AchievementTile from './achievement-tile.component.ts';
import ChoiceCards from '../../../shared/ui/choice-cards.ts';
import { gameIcon } from '../../games/components/art.ts';
import type { GameId } from '../../../shared/data/games.ts';
import type { AchievementFamily } from '../../../shared/api/api.ts';
import RecordStrip from './record-strip.component.ts';
import EmptyState from '../../../shared/ui/empty-state.ts';
import ErrorState from '../../../shared/ui/error-state.ts';
import Panel from '../../../shared/ui/panel.ts';
import LevelBar from './level-bar.component.ts';
import SectionHeading from '../../../shared/ui/section-heading.ts';
import Skeleton from '../../../shared/ui/skeleton.ts';
import { useAddress } from '../../../shared/lib/page-param.ts';
import { useCatalogue } from '../../games/stores/catalogue.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { usePeople } from '../stores/people.store.ts';
import { useRecord } from '../../games/stores/record.store.ts';

export type RecordPart = 'level' | 'record' | 'achievements' | 'history';

/** `untitled` drops the record's and the achievements' own headings, for a page whose tabs already name them. */
export default function PersonRecord(props: { handle: string; history?: boolean; mine?: boolean; show?: RecordPart[]; game?: string; blank?: string; signedOut?: boolean; untitled?: boolean })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const record = useRecord();
        const people = usePeople();
        const catalogue = useCatalogue();
        const overlay = useOverlay();
        const address = useAddress();
        onMount(() => {
            record.open(props.handle, props.signedOut === true);

            if (props.history === true)
            {
                void record.more();
            }

            return () => record.close();
        });
        const parts = createMemo(() => props.show ?? (props.history === true ? ['level', 'record', 'achievements', 'history'] : ['level', 'record', 'achievements']));
        const held = createMemo(() => record.record());
        const progress = createMemo(() => held()?.progress ?? null);
        const games = createMemo(() => (held()?.games ?? []).filter((row) => props.game === undefined || row.game === props.game));
        const summary = createMemo(() => held()?.achievements ?? null);
        const choices = createMemo(() => (summary()?.scopes ?? []).map((one) => ({
            id: one.game ?? 'all',
            label: one.game === undefined ? locale.t('achievements.everywhere') : locale.t(catalogue.byId(one.game as GameId).nameKey),
            ...(one.game === undefined ? { icon: 'games' as const } : { picture: gameIcon(one.game as GameId) }),
            count: one.earned
        })));
        const picked = createMemo(() => choices().find((one) => one.id === address.text('scope'))?.id ?? 'all');
        const scope = createMemo(() => props.game ?? picked());
        const families = createMemo(() => (summary()?.families ?? []).filter((one) => (one.game ?? 'all') === scope()));
        const scopes = createMemo(() => (summary()?.scopes ?? []).filter((one) => props.game === undefined || one.game === props.game));
        const earned = createMemo(() => scopes().reduce((total, one) => total + one.earned, 0));
        const total = createMemo(() => scopes().reduce((sum, one) => sum + one.total, 0));
        const recent = createMemo(() => props.game === undefined ? (summary()?.recent ?? []).slice(0, 6) : []);
        const again = () =>
        {
            record.refresh();

            if (props.history === true)
            {
                void record.more();
            }
        };

        const openLadder = (family: AchievementFamily) =>
        {
            void import('./achievement-ladder-sheet.component.ts').then((module) => overlay.open(
                module.default,
                { handle: props.handle, family, signedOut: props.signedOut === true },
                { label: locale.text(family.name) }
            ));
        };

        const nameOf = (handle: string) =>
        {
            const person = people.byHandle(handle);

            return person === null ? handle : locale.text(person.displayName);
        };

        const beside = (players: readonly string[], aiPlayers?: string[]) =>
            players.filter((one) => one !== props.handle).map((who) => playerName(nameOf(who), aiPlayers?.includes(who), locale)).join(locale.t('list.separator'));
        const levelled = createMemo(() => progress() !== null && parts().includes('level'));
        const pending = createMemo(() => record.loading() && held() === null);
        const unplayed = createMemo(() => held() !== null && games().length === 0);
        const unread = createMemo(() => held() === null && !record.loading() && record.failed());
        const blankWords = createMemo(() => props.blank ?? '');
        const plain = createMemo(() => blankWords() !== '');
        const played = createMemo(() => games().length > 0);
        const achieved = createMemo(() => summary() !== null && parts().includes('achievements'));
        const lately = createMemo(() => recent().length > 0);
        const listed = createMemo(() => record.history().length > 0);
        const historyRead = createMemo(() => record.historyReading());
        const refused = createMemo(() => !listed() && !record.historyLoading() && historyRead() === 'failed');
        const gathering = createMemo(() => !listed() && historyRead() === 'reading');
        const blank = createMemo(() => !listed() && historyRead() === 'read');
        const stalled = createMemo(() => listed() && record.historyFailed());
        const further = createMemo(() => listed() && record.hasMore());

        return [
            Show({
                get when() { return levelled(); },
                children: () => LevelBar({ get progress() { return progress()!; }, get mine() { return props.mine === true; } })
            }),
            Show({
                get when() { return parts().includes('record'); },
                children: () => h('section', { class: '@container' },
                    Show({
                        get when() { return props.untitled !== true; },
                        children: () => SectionHeading({ get title() { return locale.t('record.title'); } })
                    }),
                    Show({
                        get when() { return pending(); },
                        children: () => Skeleton({ class: 'h-28 w-full rounded-panel' })
                    }),
                    Show({
                        get when() { return unread(); },
                        children: () => ErrorState({
                            get error() { return record.failure(); },
                            get onRetry() { return again; },
                            class: 'rounded-panel border border-line bg-field py-6'
                        })
                    }),
                    Show({
                        get when() { return unplayed(); },
                        children: () => Panel({
                            children: () => Show({
                                get when() { return plain(); },
                                fallback: () => EmptyState({
                                    icon: 'dice',
                                    get title() { return locale.t('record.empty'); },
                                    get lead() { return locale.t('record.emptyLead'); },
                                    class: 'py-6'
                                }),
                                children: () => h('p', { class: 'text-ui-sm text-muted', 'data-record-blank': true },
                                    () => blankWords()
                                )
                            })
                        })
                    }),
                    Show({
                        get when() { return played(); },
                        children: () => h('ul', { class: 'grid gap-3 @2xl:grid-cols-2' },
                            For({
                                get each() { return games(); },
                                key: (row) => row.game,
                                children: (row) => h('li', { class: 'min-w-0' },
                                    RecordStrip({ get record() { return row(); } })
                                )
                            })
                        )
                    })
                )
            }),
            Show({
                get when() { return achieved(); },
                children: () => h('section', { class: '@container' },
                    Show({
                        get when() { return props.untitled !== true; },
                        children: () => SectionHeading({
                            get title() { return locale.t('achievements.title'); },
                            get actions()
                            {
                                return h('span', { class: 'text-ui-xs text-muted' },
                                    h('span', { class: 'tally font-semibold text-text' }, () => locale.n(earned())),
                                    ' ',
                                    () => locale.t('achievements.of', { total: locale.n(total()) })
                                );
                            }
                        })
                    }),
                    h('div', { class: 'flex flex-col gap-4' },
                        Show({
                            get when() { return lately(); },
                            children: () => h('div', { class: 'flex flex-col gap-2' },
                                h('p', { class: 'text-ui-xs font-semibold text-muted' },
                                    () => locale.t('achievements.recent')
                                ),
                                h('ul', { class: 'grid gap-2 @xl:grid-cols-2 @5xl:grid-cols-3' },
                                    For({
                                        get each() { return recent(); },
                                        key: (one) => one.id,
                                        children: (one) => h('li', { class: 'min-w-0' },
                                            AchievementTile({
                                                get achievement() { return one(); },
                                                class: 'h-full rounded-tile border border-line bg-field'
                                            })
                                        )
                                    })
                                )
                            )
                        }),
                        Show({
                            get when() { return props.game === undefined; },
                            children: () => ChoiceCards({
                                get items() { return choices(); },
                                get value() { return picked(); },
                                get label() { return locale.t('achievements.scopes'); },
                                onChange: (id) => address.write({ scope: id === 'all' ? '' : id })
                            })
                        }),
                        h('ul', { class: 'grid gap-2 @xl:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-4' },
                            For({
                                get each() { return families(); },
                                key: (one) => `${ one.game ?? 'all' }-${ one.id }`,
                                children: (one) => h('li', { class: 'min-w-0' },
                                    AchievementFamilyCard({
                                        get family() { return one(); },
                                        get onOpen() { return openLadder; }
                                    })
                                )
                            })
                        )
                    )
                )
            }),
            Show({
                get when() { return props.history === true && parts().includes('history'); },
                children: () => h('section', {},
                    SectionHeading({ get title() { return locale.t('history.title'); } }),
                    Show({
                        get when() { return gathering(); },
                        children: () => h('div', { class: 'flex flex-col gap-2', 'data-reading': true },
                            h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                            Skeleton({
                                avatar: true,
                                get lines() { return 2; },
                                class: 'rounded-tile border border-line bg-field px-3 py-2.5'
                            }),
                            Skeleton({
                                avatar: true,
                                get lines() { return 2; },
                                class: 'rounded-tile border border-line bg-field px-3 py-2.5'
                            })
                        )
                    }),
                    Show({
                        get when() { return refused(); },
                        children: () => ErrorState({
                            compact: true,
                            get error() { return record.historyFailure(); },
                            onRetry: () => void record.more(),
                            class: 'rounded-panel border border-line bg-field px-4'
                        })
                    }),
                    Show({
                        get when() { return blank(); },
                        children: () => Panel({ class: 'text-ui-sm text-muted', children: () => locale.t('history.empty') })
                    }),
                    Show({
                        get when() { return listed(); },
                        children: () => h('ul', { class: 'flex flex-col gap-2' },
                            For({
                                get each() { return record.history(); },
                                key: (row) => row.id,
                                children: (row) => h('li',
                                    {
                                        class: 'flex items-center gap-3 rounded-tile border border-line bg-field px-3 py-2.5'
                                    },
                                    h('span',
                                        {
                                            class: () =>
                                            {
                                                const rowNow = row();
                                                return [
                                                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ui-2xs font-bold',
                                                    rowNow.result === 'won'
                                                        ? 'bg-win/15 text-win'
                                                        : rowNow.result === 'drawn'
                                                            ? 'bg-gold/15 text-gold'
                                                            : rowNow.result === 'abandoned'
                                                                ? 'bg-danger/15 text-danger'
                                                                : 'bg-raised text-muted'
                                                ].join(' ');
                                            }
                                        },
                                        () => locale.t(`history.result.${ row().result }`)
                                    ),
                                    h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                                        h('span', { class: 'truncate text-ui-sm font-semibold text-text' },
                                            () => locale.t(catalogue.byId(row().game as never).nameKey)
                                        ),
                                        h('span', { class: 'truncate text-ui-2xs text-muted' },
                                            () =>
                                            {
                                                const rowNow = row();
                                                return locale.t(
                                                    'history.against',
                                                    { players: beside(rowNow.players, rowNow.aiPlayers) }
                                                );
                                            }
                                        )
                                    ),
                                    Show({
                                        get when()
                                        {
                                            const rowNow = row();
                                            return rowNow.ratingAfter !== undefined && rowNow.ratingBefore !== undefined;
                                        },
                                        children: () => h('span',
                                            {
                                                class: () =>
                                                {
                                                    const rowNow = row();
                                                    return [
                                                        'tally shrink-0 text-ui-xs font-semibold',
                                                        rowNow.ratingAfter! >= rowNow.ratingBefore!
                                                            ? 'text-win'
                                                            : 'text-muted'
                                                    ].join(' ');
                                                }
                                            },
                                            () => locale.n(row().ratingAfter!)
                                        )
                                    })
                                )
                            })
                        )
                    }),
                    Show({
                        get when() { return stalled(); },
                        children: () => h('p', { class: 'mt-3 text-center text-ui-xs text-danger' },
                            () => locale.t('record.moreFailed')
                        )
                    }),
                    Show({
                        get when() { return further(); },
                        children: () => LoadMore({
                            get label() { return locale.t('history.more'); },
                            get loading() { return record.historyLoading(); },
                            onMore: () => void record.more()
                        })
                    })
                )
            })
        ];
    });
}
