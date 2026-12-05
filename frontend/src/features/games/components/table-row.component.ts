import { Link, createMemo, h, Show, componentScope } from 'azerothjs';

import type { TableSummary } from '../../../shared/api/api.ts';
import type { GameId } from '../../../shared/data/games.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { faceOf } from '../lib/clocks.ts';
import { nuraOf } from '../../wallet/lib/nura.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useCatalogue } from '../stores/catalogue.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Badge from '../../../shared/ui/badge.ts';
import type { Tone } from '../../../shared/ui/variants.ts';
import GameIcon from './game-icon.component.ts';

const STATE: Record<'open' | 'ready' | 'playing', { key: MessageKey; tone: Tone }> = {
    open: { key: 'home.table.open', tone: 'neutral' },
    ready: { key: 'home.table.ready', tone: 'live' },
    playing: { key: 'home.table.playing', tone: 'accent' }
};

export default function TableRow(props: { table: TableSummary })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const catalogue = useCatalogue();
        const game = createMemo(() => catalogue.byId(props.table.game as GameId));
        const state = createMemo(() => STATE[props.table.status === 'playing' ? 'playing' : (props.table.status === 'ready' ? 'ready' : 'open')]);
        const paired = createMemo(() => props.table.teams);
        const paid = createMemo(() => props.table.stake !== undefined);
        const clocked = createMemo(() => props.table.clock !== undefined);
        const clockFace = createMemo(() => props.table.clock === undefined ? '' : faceOf(locale, props.table.clock));
        const stakeFigure = createMemo(() => locale.n(nuraOf(props.table.stake ?? '0'), { maximumFractionDigits: 4 }));

        return Link({
            get to() { return `/app/play/${ props.table.id }`; },
            class: 'group flex min-h-16 min-w-0 items-center gap-3 rounded-tile border border-line bg-field px-3 py-2.5 transition-colors duration-150 hover:border-line-strong hover:bg-raised',
            children: () => [
                h('span',
                    {
                        class: 'flex h-11 w-11 shrink-0 items-center justify-center rounded-tile border border-line bg-raised/60'
                    },
                    GameIcon({ get game() { return game().id; }, class: 'h-9 w-9' })
                ),
                h('span', { class: 'flex min-w-0 flex-1 flex-col gap-0.5' },
                    h('span',
                        {
                            class: 'flex h-[1lh] min-w-0 flex-wrap content-start items-baseline gap-x-1.5 overflow-hidden text-ui-sm'
                        },
                        h('span', { class: 'truncate font-semibold text-text', dir: 'auto' }, () => props.table.name ?? locale.t(game().nameKey)),
                        Show({
                            get when() { return paid(); },
                            children: () => h('span',
                                {
                                    class: 'shrink-0 rounded-full bg-madder px-1.5 text-ui-2xs font-semibold text-bright-ink',
                                    'data-stake': true
                                },
                                h('span', { class: 'sr-only' }, () => locale.t('create.stake'), ' '),
                                h('span', { class: 'tally' }, () => stakeFigure()),
                                ' ', () => locale.plural('wallet.unit', nuraOf(props.table.stake ?? '0'))
                            )
                        }),
                        Show({
                            get when() { return paired(); },
                            children: () => h('span',
                                {
                                    class: 'shrink-0 rounded-full border border-line px-1.5 text-ui-2xs font-semibold text-muted',
                                    'data-format': 'teams'
                                },
                                () => locale.t('create.format.teams')
                            )
                        }),
                        Show({
                            get when() { return clocked(); },
                            children: () => h('span',
                                {
                                    class: 'tally shrink-0 rounded-full border border-line px-1.5 text-ui-2xs font-semibold text-muted',
                                    'data-clock': true
                                },
                                h('span', { class: 'sr-only' }, () => locale.t('create.clock'), ' '),
                                () => clockFace()
                            )
                        }),
                        h('span', { class: 'tally shrink-0 text-ui-xs text-faint' }, () => props.table.code)
                    ),
                    h('span',
                        {
                            class: 'flex h-[1lh] min-w-0 flex-wrap content-start items-center gap-x-1.5 overflow-hidden text-ui-xs text-muted'
                        },
                        h('span', { class: 'shrink-0' },
                            h('span', { class: 'tally' },
                                () => `${ locale.n(props.table.taken) }/${ locale.n(props.table.seats) }`
                            ),
                            ' ',
                            () => locale.t('home.table.seated')
                        ),
                        Show({
                            get when() { return props.table.voice !== 'off'; },
                            children: () => h('span',
                                {
                                    class: 'flex shrink-0 items-center text-accent',
                                    role: 'img',
                                    'aria-label': () => locale.t(
                                        props.table.voice === 'team' ? 'voice.teamHas' : 'voice.tableHas'
                                    )
                                },
                                Icon({ name: 'voice', get size() { return 12; } })
                            )
                        }),
                        h('span', { class: 'flex min-w-16 flex-1 items-center gap-1.5' },
                            h('span',
                                { class: 'h-1 w-1 shrink-0 rounded-full bg-current opacity-50', 'aria-hidden': 'true' }
                            ),
                            h('span', { class: 'truncate' },
                                () => locale.relative(Date.parse(props.table.createdAt), { style: 'short' })
                            )
                        )
                    )
                ),
                Badge({ dot: true, get text() { return locale.t(state().key); }, get tone() { return state().tone; } }),
                Icon({
                    name: 'chevron-right',
                    get size() { return 16; },
                    class: 'icon-flip shrink-0 text-faint transition-colors group-hover:text-muted'
                })
            ]
        });
    });
}
