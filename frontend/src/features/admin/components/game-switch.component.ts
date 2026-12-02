import { createMemo, h, Show, componentScope } from 'azerothjs';

import type { AdminPlay } from '../../../../../backend/src/contract.ts';
import { GAMES } from '../../../shared/data/games.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import GameIcon from '../../games/components/game-icon.component.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import type { Tone } from '../../../shared/ui/variants.ts';

export type PlayRow = AdminPlay['games'][number];

export const GAME_COLUMNS = '@2xl:grid-cols-[2.75rem_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_10rem]';

type PlayStatus = PlayRow['status'];

const WORDS: Record<PlayStatus, MessageKey> = {
    available: 'admin.play.status.available',
    disabled: 'admin.play.status.disabled',
    'coming-soon': 'admin.play.status.coming-soon'
};

const TONES: Record<PlayStatus, Tone> = {
    available: 'live',
    disabled: 'gold',
    'coming-soon': 'neutral'
};

export default function GameSwitch(props: { row: PlayRow; onSwitch: (on: boolean) => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const known = createMemo(() => GAMES.find((one) => one.id === props.row.game) ?? null);
        const name = createMemo(() =>
        {
            const knownNow = known();
            return knownNow === null ? props.row.game : locale.t(knownNow.nameKey);
        });
        const on = createMemo(() => props.row.status === 'available');
        const off = createMemo(() => props.row.status === 'disabled');
        const soon = createMemo(() => props.row.status === 'coming-soon');
        const word = createMemo(() => locale.t(WORDS[props.row.status]));
        const tone = createMemo(() => TONES[props.row.status]);
        const matches = createMemo(() => props.row.matches);
        const tables = createMemo(() => props.row.tables);
        const offLabel = createMemo(() => locale.t('admin.play.offLabel', { game: name() }));
        const onLabel = createMemo(() => locale.t('admin.play.onLabel', { game: name() }));

        return h('div',
            {
                class: () => `flex flex-wrap items-center gap-x-3 gap-y-2 p-3 sm:p-4 @2xl:grid @2xl:gap-x-4 ${ GAME_COLUMNS }`,
                'data-game': () => props.row.game,
                'data-status': () => props.row.status
            },
            Show({
                get when() { return known(); },
                fallback: () => h('span', { class: 'h-11 w-11 shrink-0 rounded-tile bg-raised', 'aria-hidden': 'true' }),
                children: (shown) => GameIcon({ get game() { return shown().id; }, class: 'h-11 w-11 shrink-0' })
            }),
            h('div', { class: 'flex min-w-0 flex-1 flex-col gap-1 @2xl:contents' },
                h('div', { class: 'flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1' },
                    h('span', { class: 'title truncate text-ui-md text-text', 'data-name': true }, () => name()),
                    Badge({ dot: true, get text() { return word(); }, get tone() { return tone(); } })
                ),
                h('p',
                    {
                        class: 'flex flex-wrap items-center gap-x-1.5 text-ui-xs text-muted @2xl:contents',
                        'data-counts': true
                    },
                    h('span', { class: '@2xl:text-ui-sm @2xl:text-text' },
                        h('span', { class: 'tally' }, () => locale.n(matches())),
                        ' ',
                        h('span', { class: '@2xl:sr-only' }, () => locale.plural('admin.play.matches', matches()))
                    ),
                    h('span',
                        {
                            class: 'relative ps-3 before:absolute before:start-1 before:top-[calc(50%-0.125rem)] before:h-1 before:w-1 before:rounded-full before:bg-current before:opacity-50 @2xl:ps-0 @2xl:text-ui-sm @2xl:text-text @2xl:before:hidden'
                        },
                        h('span', { class: 'tally' }, () => locale.n(tables())),
                        ' ',
                        h('span', { class: '@2xl:sr-only' }, () => locale.plural('admin.play.tables', tables()))
                    )
                )
            ),
            h('div', { class: 'ms-auto flex shrink-0 items-center @2xl:justify-end' },
                Show({
                    get when() { return on(); },
                    children: () => Button({
                        variant: 'destructive',
                        size: 'sm',
                        get label() { return offLabel(); },
                        onClick: () => props.onSwitch(false),
                        children: () => locale.t('admin.play.off')
                    })
                }),
                Show({
                    get when() { return off(); },
                    children: () => Button({
                        variant: 'primary',
                        size: 'sm',
                        get label() { return onLabel(); },
                        onClick: () => props.onSwitch(true),
                        children: () => locale.t('admin.play.on')
                    })
                }),
                Show({
                    get when() { return soon(); },
                    children: () => h('span', { class: 'text-ui-xs text-muted', 'data-soon': true },
                        () => locale.t('admin.play.soon')
                    )
                })
            )
        );
    });
}
