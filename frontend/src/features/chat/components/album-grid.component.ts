import { createMemo, h, For, Show, componentScope } from 'azerothjs';

import type { Message } from '../data/chat.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { useFileLoads, type FileFault } from '../stores/file-loads.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { albumRows } from './album-rows.ts';
import { FILE_FAULTS } from './file-parts.ts';
import { sizeSaid } from './gist.ts';
import MediaTile from './media-tile.component.ts';

/** Which of several faults is said for the whole album: one that was tampered with before anything else. */
const WORST: readonly FileFault[] = ['tampered', 'unshowable', 'gone', 'failed'];

/**
 * An album's photos and videos as one grid in one bubble (MS-D46): rows of up to three, each item at
 * its own proportions within its row, nothing fetched until it is pressed or "Download all" is, which
 * fetches them one after another. What kept any of them away is said once under the grid, the worst
 * first, with Try again for those that could not be fetched.
 */
export default function AlbumGrid(props: {
    items: readonly Message[];
    mine: boolean;

    /** The bubble's time, kept room for under the grid when no caption is under it. */
    reserve: string;
    trail: boolean;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const loads = useFileLoads();
        const rows = createMemo(() => albumRows(props.items));
        const album = createMemo(() => props.items.length === 0 ? undefined : props.items[0].album);
        const holds = createMemo(() => album()?.holds ?? 'photo');
        const name = createMemo(() => locale.t(`chat.albumGist.${ holds() }`, { count: props.items.length }));
        const states = createMemo(() => props.items.map((item) => loads.stateOf(item)));
        const untouched = createMemo(() => props.items.filter((_, place) => states()[place] === null));
        const failed = createMemo(() => props.items.filter((_, place) =>
        {
            const state = states()[place];

            return state !== null && state.at === 'fault' && state.fault === 'failed';
        }));
        const busy = createMemo(() => states().some((state) => state !== null && state.at === 'loading'));
        const offered = createMemo(() => untouched().length > 0 && !busy());
        const left = createMemo(() => sizeSaid(untouched().reduce((sum, item) => sum + (item.file?.bytes ?? 0), 0), locale));
        const worst = createMemo(() => WORST.find((fault) => states().some((state) => state !== null && state.at === 'fault' && state.fault === fault)) ?? null);
        const alarming = createMemo(() => worst() === 'tampered');
        const retry = createMemo(() => failed().length > 0);
        const mine = createMemo(() => props.mine);
        const reserve = createMemo(() => props.reserve);
        const room = createMemo(() => props.trail ? 'invisible ps-2 pe-4' : 'invisible ps-2');

        return h('div',
            {
                class: 'flex max-w-full flex-col gap-1 py-0.5',
                role: 'group',
                dir: () => locale.dir(),
                'aria-label': () => name(),
                'data-album': () => album()?.id ?? ''
            },
            h('div', { class: '-mx-1.5 flex w-72 max-w-full flex-col gap-0.5 overflow-hidden rounded-[0.8rem]' },
                For({
                    get each() { return rows(); },
                    key: (row) => row.key,
                    children: (row) => h('div', { class: 'flex gap-0.5', 'data-row': true, style: () => `aspect-ratio: ${ row().shape }` },
                        For({
                            get each() { return row().tiles; },
                            key: (tile) => tile.message.id,
                            children: (tile) => h('div',
                                {
                                    class: 'relative min-w-0 overflow-hidden bg-black/20',
                                    style: () => `flex: ${ tile().shape } 1 0%`
                                },
                                MediaTile({ get message() { return tile().message; }, inAlbum: true })
                            )
                        })
                    )
                })
            ),
            Show({
                get when() { return offered(); },
                children: () => h('button',
                    {
                        type: 'button',
                        'data-all': true,
                        class: () => [
                            'flex cursor-pointer items-center gap-1.5 self-start rounded-full px-1 py-0.5 text-ui-xs font-semibold underline-offset-2 hover:underline coarse:min-h-11',
                            mine() ? 'text-accent-ink' : 'text-accent'
                        ].join(' '),
                        onClick: () => void loads.all(untouched())
                    },
                    Icon({ name: 'download', get size() { return 14; } }),
                    () => locale.t('chat.album.downloadAll', { size: left() })
                )
            }),
            Show({
                get when() { return worst() !== null; },
                children: () => h('span',
                    {
                        class: () => [
                            'flex items-start gap-1 text-ui-2xs leading-snug',
                            alarming() ? 'text-danger' : mine() ? 'text-accent-ink/85' : 'text-muted'
                        ].join(' '),
                        role: () => alarming() ? 'alert' : 'status',
                        'data-fault': () => worst() ?? ''
                    },
                    h('span', { class: 'min-w-0 flex-1' },
                        () =>
                        {
                            const worstNow = worst();
                            return worstNow === null ? '' : locale.t(FILE_FAULTS[worstNow]);
                        },
                        Show({
                            get when() { return retry(); },
                            children: () => h('button',
                                {
                                    type: 'button',
                                    class: 'relative ms-1 cursor-pointer font-semibold underline-offset-2 hover:underline coarse:before:absolute coarse:before:-inset-x-1 coarse:before:-inset-y-3.5',
                                    onClick: () => void loads.all(failed())
                                },
                                () => locale.t('common.retry')
                            )
                        })
                    )
                )
            }),
            Show({
                get when() { return reserve() !== ''; },
                children: () => h('span', { class: 'flex min-h-3 text-ui-2xs leading-none', 'aria-hidden': 'true' },
                    h('span', { class: () => `ms-auto ${ room() }` }, () => reserve())
                )
            })
        );
    });
}
