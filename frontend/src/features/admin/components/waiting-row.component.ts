import { createMemo, h, Show, For, componentScope } from 'azerothjs';

import { adminOutranks as outranks } from '../../../../../backend/src/contract.ts';
import type { AdminTables } from '../../../../../backend/src/contract.ts';
import { GAMES } from '../../../shared/data/games.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { nuraOf } from '../../wallet/lib/nura.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import GameIcon from '../../games/components/game-icon.component.ts';
import Avatar from '../../../shared/ui/avatar.ts';
import Badge from '../../../shared/ui/badge.ts';
import Button from '../../../shared/ui/button.ts';
import type { PlayReader } from './match-row.component.ts';
import When from '../../../shared/ui/when.ts';

export type AdminTableRow = AdminTables['rows'][number];

const PRIVACY_WORDS: Record<AdminTableRow['privacy'], MessageKey> = {
    public: 'admin.play.privacy.public',
    friends: 'admin.play.privacy.friends',
    invite: 'admin.play.privacy.invite',
    room: 'admin.play.privacy.room'
};

export const TABLE_COLUMNS = '@3xl:grid-cols-[2.5rem_minmax(0,1.5fr)_minmax(0,1.3fr)_9rem]';

export default function WaitingRow(props: { table: AdminTableRow; reader?: PlayReader; onClose?: () => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const known = createMemo(() => GAMES.find((one) => one.id === props.table.game) ?? null);
        const name = createMemo(() =>
        {
            const knownNow = known();
            return knownNow === null ? props.table.game : locale.t(knownNow.nameKey);
        });
        const pace = createMemo(() => locale.t(props.table.mode === 'live' ? 'games.mode.live' : 'games.mode.turns'));
        const privacy = createMemo(() => locale.t(PRIVACY_WORDS[props.table.privacy]));
        const taken = createMemo(() => props.table.taken);
        const seats = createMemo(() => props.table.seats);
        const opened = createMemo(() => locale.t('admin.play.table.opened', { when: locale.relative(Date.parse(props.table.at)) }));
        const quick = createMemo(() => props.table.quick);
        const staked = createMemo(() => props.table.stake !== undefined);
        const stake = createMemo(() => props.table.stake === undefined ? '' : `${ locale.n(nuraOf(props.table.stake), { maximumFractionDigits: 4 }) } ${ locale.plural('wallet.unit', nuraOf(props.table.stake)) }`);
        const hostHandle = createMemo(() => props.table.host?.handle ?? '');
        const peopled = createMemo(() => props.table.people.length > 0);
        const reader = createMemo(() => props.reader ?? null);
        const sitting = createMemo(() => reader() !== null && props.table.people.some((one) => one.handle === reader()!.handle));
        const above = createMemo(() => reader() !== null && props.table.people.some((one) => !outranks(reader()!.role, one.staff ?? null)));
        const closable = createMemo(() => reader() !== null && props.onClose !== undefined && !sitting() && !above());
        const barred = createMemo(() => reader() !== null && (sitting() || above()));
        const barredWhy = createMemo(() => locale.t(sitting() ? 'admin.play.close.yours' : 'admin.play.close.above'));
        const closeLabel = createMemo(() => locale.t('admin.play.closeLabel', { game: name(), code: props.table.code.toUpperCase() }));

        return h('div',
            {
                class: () => `flex flex-col gap-2 px-4 py-3 @3xl:grid @3xl:items-center @3xl:gap-x-4 @3xl:gap-y-1.5 ${ TABLE_COLUMNS }`,
                'data-table': () => props.table.id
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
                            () => props.table.code
                        ),
                        Show({
                            get when() { return staked(); },
                            children: () => h('span', { class: 'flex', 'data-stake': true },
                                Badge({ get text() { return stake(); }, tone: 'madder' })
                            )
                        }),
                        Show({
                            get when() { return quick(); },
                            children: () => h('span', { class: 'flex', 'data-quick': true },
                                Badge({ get text() { return locale.t('admin.play.table.quick'); }, tone: 'accent' })
                            )
                        })
                    ),
                    h('span', { class: 'facts text-ui-xs text-faint' },
                        h('span', { 'data-pace': true }, () => pace()),
                        h('span', { 'data-privacy': true }, () => privacy()),
                        h('span', { 'data-seated': true },
                            h('span', { class: 'tally' }, () => locale.n(taken())),
                            ' ',
                            () => locale.t('admin.play.table.of', { seats: locale.n(seats()) })
                        ),
                        When({ get at() { return props.table.at; }, get said() { return opened(); } })
                    )
                ),
                Show({
                    get when() { return closable(); },
                    children: () => h('div',
                        {
                            class: 'ms-auto flex shrink-0 items-center @3xl:col-start-4 @3xl:row-start-1 @3xl:justify-end',
                            'data-close': true
                        },
                        Button({
                            variant: 'destructive',
                            size: 'sm',
                            get label() { return closeLabel(); },
                            onClick: () => props.onClose?.(),
                            children: () => locale.t('admin.play.close')
                        })
                    )
                })
            ),
            Show({
                get when() { return peopled(); },
                children: () => h('ul',
                    { class: 'flex flex-wrap gap-x-3 gap-y-1.5 @3xl:col-start-3 @3xl:row-start-1', 'data-people': true },
                    For({
                        get each() { return props.table.people; },
                        key: (one) => one.seat,
                        children: (one) => h('li',
                            {
                                class: 'flex min-w-0 items-center gap-1.5',
                                'data-host': () => one().handle === hostHandle() ? 'true' : undefined
                            },
                            Avatar({ get person() { return one(); }, size: 'xs' }),
                            h('span', { class: 'truncate text-ui-xs text-muted', dir: 'ltr' }, () => one().handle),
                            h('span', { class: 'shrink-0 text-gold', hidden: () => one().handle !== hostHandle() },
                                Icon({ name: 'crest-crown', get size() { return 12; } }),
                                h('span', { class: 'sr-only' }, () => locale.t('admin.play.table.host'))
                            )
                        )
                    })
                )
            }),
            Show({
                get when() { return barred(); },
                children: () => h('p', { class: 'text-ui-xs text-faint @3xl:col-span-3 @3xl:col-start-2', 'data-close-barred': true },
                    () => barredWhy()
                )
            })
        );
    });
}
