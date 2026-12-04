import { createMemo, h, Show, For, componentScope } from 'azerothjs';

import { adminOutranks as outranks, type StaffRole, type StuckKind } from '../../../../../backend/src/contract.ts';
import type { AdminMatches } from '../../../../../backend/src/contract.ts';
import { GAMES } from '../../../shared/data/games.ts';
import { nuraOf } from '../../wallet/lib/nura.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import GameIcon from '../../games/components/game-icon.component.ts';
import Avatar from '../../../shared/ui/avatar.ts';
import Badge from '../../../shared/ui/badge.ts';
import Button from '../../../shared/ui/button.ts';
import When from '../../../shared/ui/when.ts';

export type AdminMatchRow = AdminMatches['rows'][number];

export interface PlayReader
{
    handle: string;
    role: StaffRole | null;
}

const STUCK_WORDS: Record<StuckKind, MessageKey> = {
    'no-engine': 'admin.play.stuck.no-engine',
    'no-turn': 'admin.play.stuck.no-turn',
    'no-autoplay': 'admin.play.stuck.no-autoplay',
    refused: 'admin.play.stuck.refused',
    threw: 'admin.play.stuck.threw'
};

export const MATCH_COLUMNS = '@3xl:grid-cols-[2.5rem_minmax(0,1.5fr)_minmax(0,1.3fr)_9rem]';

export default function MatchRow(props: { match: AdminMatchRow; reader?: PlayReader; onEnd?: () => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const known = createMemo(() => GAMES.find((one) => one.id === props.match.game) ?? null);
        const name = createMemo(() =>
        {
            const knownNow = known();
            return knownNow === null ? props.match.game : locale.t(knownNow.nameKey);
        });
        const pace = createMemo(() => locale.t(props.match.mode === 'live' ? 'games.mode.live' : 'games.mode.turns'));
        const started = createMemo(() => locale.t('admin.play.match.started', { when: locale.relative(Date.parse(props.match.startedAt)) }));
        const deadline = createMemo(() => props.match.deadline ?? '');
        const timed = createMemo(() => deadline() !== '');
        const turn = createMemo(() => timed() ? locale.t('admin.play.match.turn', { when: locale.relative(Date.parse(deadline())) }) : '');
        const staked = createMemo(() => props.match.stake !== undefined);
        const stake = createMemo(() => props.match.stake === undefined ? '' : `${ locale.n(nuraOf(props.match.stake), { maximumFractionDigits: 4 }) } ${ locale.plural('wallet.unit', nuraOf(props.match.stake)) }`);
        const stuck = createMemo(() => props.match.stuck ?? null);
        const stranded = createMemo(() => stuck() !== null);
        const why = createMemo(() =>
        {
            const stuckNow = stuck();
            return stuckNow === null ? '' : locale.t(STUCK_WORDS[stuckNow.kind]);
        });
        const since = createMemo(() =>
        {
            const stuckNow = stuck();
            return stuckNow === null ? '' : stuckNow.since;
        });
        const sinceSaid = createMemo(() =>
        {
            const stuckNow = stuck();
            return stuckNow === null
                ? ''
                : locale.t('admin.play.match.since', { when: locale.relative(Date.parse(stuckNow.since)) });
        });
        const reader = createMemo(() => props.reader ?? null);
        const playing = createMemo(() => reader() !== null && props.match.players.some((one) => one.handle === reader()!.handle));
        const above = createMemo(() => reader() !== null && props.match.players.some((one) => !outranks(reader()!.role, one.staff ?? null)));
        const endable = createMemo(() => reader() !== null && props.onEnd !== undefined && !playing() && !above());
        const barred = createMemo(() => reader() !== null && (playing() || above()));
        const barredWhy = createMemo(() => locale.t(playing() ? 'admin.play.end.yours' : 'admin.play.end.above'));
        const endLabel = createMemo(() => locale.t('admin.play.endLabel', { game: name(), code: props.match.code.toUpperCase() }));

        return h('div',
            {
                class: () => `flex flex-col gap-2 px-4 py-3 @3xl:grid @3xl:items-center @3xl:gap-x-4 @3xl:gap-y-1.5 ${ MATCH_COLUMNS }`,
                'data-match': () => props.match.id
            },
            h('div', { class: 'flex items-center gap-3 @3xl:contents' },
                Show({
                    get when() { return known(); },
                    fallback: () => h('span',
                        {
                            class: 'h-10 w-10 shrink-0 rounded-tile bg-raised @3xl:col-start-1 @3xl:row-start-1',
                            'aria-hidden': 'true'
                        }
                    ),
                    children: (shown) => GameIcon({
                        get game() { return shown().id; },
                        class: 'h-10 w-10 shrink-0 @3xl:col-start-1 @3xl:row-start-1'
                    })
                }),
                h('div', { class: 'flex min-w-0 flex-1 flex-col gap-1 @3xl:col-start-2 @3xl:row-start-1' },
                    h('span', { class: 'flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1' },
                        h('span', { class: 'truncate text-ui-sm font-semibold text-text', 'data-name': true },
                            () => name()
                        ),
                        h('span',
                            {
                                class: 'tally text-ui-xs font-semibold uppercase tracking-wide text-muted',
                                'data-code': true
                            },
                            () => props.match.code
                        ),
                        Show({
                            get when() { return staked(); },
                            children: () => h('span', { class: 'flex', 'data-stake': true },
                                Badge({ get text() { return stake(); }, tone: 'madder' })
                            )
                        }),
                        Show({
                            get when() { return stranded(); },
                            children: () => h('span', { class: 'flex', 'data-stuck-mark': true },
                                Badge({ dot: true, get text() { return locale.t('admin.play.stuck'); }, tone: 'danger' })
                            )
                        })
                    ),
                    h('span', { class: 'facts text-ui-xs text-faint' },
                        h('span', { 'data-pace': true }, () => pace()),
                        When({ get at() { return props.match.startedAt; }, get said() { return started(); } }),
                        Show({
                            get when() { return timed(); },
                            children: () => When({ get at() { return deadline(); }, get said() { return turn(); } })
                        })
                    )
                ),
                Show({
                    get when() { return endable(); },
                    children: () => h('div',
                        {
                            class: 'ms-auto flex shrink-0 items-center @3xl:col-start-4 @3xl:row-start-1 @3xl:justify-end',
                            'data-end': true
                        },
                        Button({
                            variant: 'destructive',
                            size: 'sm',
                            get label() { return endLabel(); },
                            onClick: () => props.onEnd?.(),
                            children: () => locale.t('admin.play.end')
                        })
                    )
                })
            ),
            h('ul',
                { class: 'flex flex-wrap gap-x-3 gap-y-1.5 @3xl:col-start-3 @3xl:row-start-1', 'data-players': true },
                For({
                    get each() { return props.match.players; },
                    key: (one) => one.seat,
                    children: (one) => h('li', { class: 'flex min-w-0 items-center gap-1.5' },
                        Avatar({ get person() { return one(); }, size: 'xs' }),
                        h('span', { class: 'truncate text-ui-xs text-muted', dir: 'ltr' }, () => one().handle)
                    )
                })
            ),
            Show({
                get when() { return stranded(); },
                children: () => h('p',
                    {
                        class: 'flex flex-wrap items-center gap-x-2 text-ui-xs text-danger @3xl:col-span-3 @3xl:col-start-2',
                        'data-stuck': true
                    },
                    h('span', {}, () => why()),
                    When({ get at() { return since(); }, get said() { return sinceSaid(); } })
                )
            }),
            Show({
                get when() { return barred(); },
                children: () => h('p', { class: 'text-ui-xs text-faint @3xl:col-span-3 @3xl:col-start-2', 'data-end-barred': true },
                    () => barredWhy()
                )
            })
        );
    });
}
