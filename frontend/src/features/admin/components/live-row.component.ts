import { Link, createMemo, h, For, componentScope } from 'azerothjs';

import type { AdminLive } from '../../../../../backend/src/contract.ts';
import { GAMES } from '../../../shared/data/games.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { handleParts, ROLE_WORDS } from '../lib/staff-words.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import Said from './said.component.ts';
import When from '../../../shared/ui/when.component.ts';

export type AdminLiveRow = AdminLive['rows'][number];

export const LIVE_COLUMNS = '@2xl:grid-cols-[2.5rem_minmax(0,1.5fr)_minmax(0,2fr)_minmax(0,1fr)_1rem]';

export default function LiveRow(props: { row: AdminLiveRow })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const row = createMemo(() => props.row);
        const name = createMemo(() => row().displayName);
        const handle = createMemo(() => row().handle);
        const ranked = createMemo(() => row().staff !== undefined);
        const roleWord = createMemo(() =>
        {
            const rowNow = row();
            return rowNow.staff === undefined ? '' : locale.t(ROLE_WORDS[rowNow.staff]);
        });
        const away = createMemo(() => row().state === 'away');
        const since = createMemo(() => row().since);
        const came = createMemo(() => locale.t('admin.live.came', { when: locale.relative(Date.parse(row().since)) }));
        const nameOf = (game: string) =>
        {
            const known = GAMES.find((one) => one.id === game);

            return known === undefined ? game : locale.t(known.nameKey);
        };
        const doing = createMemo(() => { const rowNow = row(); return [
            ...rowNow.tables.map((table) => ({
                key: `table ${ table.code }`,
                parts: handleParts(locale.t(table.playing ? 'admin.live.playing' : 'admin.live.waiting', { game: nameOf(table.game), code: '{code}' }), { code: table.code.toUpperCase() })
            })),
            ...(rowNow.call === undefined ? [] : [{ key: 'call', parts: handleParts(locale.t('admin.live.call', { code: '{code}' }), { code: rowNow.call.code.toUpperCase() }) }]),
            ...(rowNow.tables.length === 0 ? [{ key: 'idle', parts: [{ at: 0, text: locale.t('admin.live.idle'), handle: false }] }] : [])
        ]; });

        return Link({
            to: () => `/admin/people/${ encodeURIComponent(props.row.handle) }`,
            get class()
            {
                return `flex items-start gap-3 px-4 py-3 transition-colors duration-150 hover:bg-raised @2xl:grid @2xl:items-center @2xl:gap-x-4 ${ LIVE_COLUMNS }`;
            },
            'data-open': true,
            children: () => [
                h('span', { class: 'flex shrink-0 @2xl:col-start-1 @2xl:row-start-1' },
                    Avatar({ get person() { return row(); }, size: 'md' })
                ),
                h('span', { class: 'flex min-w-0 flex-1 flex-col gap-1 @2xl:contents' },
                    h('span',
                        {
                            class: 'flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 @2xl:col-start-2 @2xl:row-start-1'
                        },
                        h('span',
                            { class: 'truncate text-ui-sm font-semibold text-text', dir: 'auto', 'data-name': true },
                            () => name()
                        ),
                        h('span', { class: 'truncate text-ui-xs text-muted', dir: 'ltr' }, '@', () => handle()),
                        h('span', { class: 'flex', 'data-role': true, hidden: () => !ranked() },
                            Badge({ get text() { return roleWord(); }, tone: 'accent' })
                        ),
                        h('span', { class: 'flex', 'data-away': true, hidden: () => !away() },
                            Badge({ dot: true, get text() { return locale.t('admin.live.away'); }, tone: 'gold' })
                        )
                    ),
                    h('span', { class: 'text-ui-xs text-faint @2xl:col-start-4 @2xl:row-start-1', 'data-came': true },
                        When({ get at() { return since(); }, get said() { return came(); } })
                    ),
                    h('ul',
                        {
                            class: 'flex flex-col gap-0.5 text-ui-xs text-muted @2xl:col-start-3 @2xl:row-start-1',
                            'data-doing': true
                        },
                        For({
                            get each() { return doing(); },
                            key: (one) => one.key,
                            children: (one) => h('li', {}, Said({ get parts() { return one().parts; } }))
                        })
                    )
                ),
                Icon({
                    name: 'chevron-right',
                    get size() { return 16; },
                    class: 'icon-flip mt-3 shrink-0 text-faint @2xl:col-start-5 @2xl:row-start-1 @2xl:mt-0'
                })
            ]
        });
    });
}
