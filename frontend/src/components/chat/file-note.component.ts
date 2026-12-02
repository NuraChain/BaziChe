import { createMemo, h, Show, componentScope } from 'azerothjs';

import type { Message } from '../../data/chat.ts';
import Icon from '../../shared/icons/icon.component.ts';
import { useChat } from '../../stores/chat.store.ts';
import { useFileLoads } from '../../stores/file-loads.store.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import { extensionOf, FILE_FAULTS, middleOf } from './file-parts.ts';
import { sizeSaid } from './gist.ts';
import MediaTile from './media-tile.component.ts';

/**
 * A photo, a video or a file in its bubble. Nothing is fetched until it is pressed: a photo or a video
 * shows its thumb, blurred, at its own proportions, with how large it is (and a video how long), and
 * a file its name, its size and its type, each with a download button. Pressed, a ring fills as it
 * comes (a second press stops it); come, a photo is shown and opens full screen, a video plays in the
 * bubble, and a file is saved under its name. Never shown inline as anything its bytes did not say.
 */
export default function FileNote(props: {
    message: Message;
    mine: boolean;

    /** The bubble's time, kept room for at the end of the lower line when no caption is under it. */
    reserve: string;
    trail: boolean;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const chat = useChat();
        const loads = useFileLoads();
        const file = createMemo(() => props.message.file!);
        const mine = createMemo(() => props.mine);
        const shown = createMemo(() => file().as !== 'file');
        const state = createMemo(() => loads.stateOf(props.message));
        const ready = createMemo(() =>
        {
            const stateNow = state();
            return stateNow !== null && stateNow.at === 'ready';
        });
        const loading = createMemo(() =>
        {
            const stateNow = state();
            return stateNow !== null && stateNow.at === 'loading';
        });
        const fraction = createMemo(() =>
        {
            const stateNow = state();
            return stateNow !== null && stateNow.at === 'loading' ? stateNow.fraction : 0;
        });
        const fault = createMemo(() =>
        {
            const stateNow = state();
            return stateNow !== null && stateNow.at === 'fault' ? stateNow.fault : null;
        });
        const refused = createMemo(() => fault() === 'refused');
        const alarming = createMemo(() => fault() === 'tampered' || refused());
        const url = createMemo(() =>
        {
            const stateNow = state();
            return stateNow !== null && stateNow.at === 'ready' ? stateNow.url : '';
        });
        const size = createMemo(() => sizeSaid(file().bytes, locale));
        const sending = createMemo(() => chat.uploadOf(props.message.id));
        const uploading = createMemo(() => sending() !== null);
        const ratio = createMemo(() =>
        {
            const fileNow = file();
            return fileNow.w !== undefined && fileNow.h !== undefined ? `${ fileNow.w } / ${ fileNow.h }` : '4 / 3';
        });
        const wide = createMemo(() =>
        {
            const fileNow = file();
            return fileNow.w !== undefined && fileNow.h !== undefined && fileNow.w >= fileNow.h;
        });
        const label = createMemo(() => loading() ? locale.t('chat.file.cancel') : locale.t('chat.file.download', { name: file().name, size: size() }));
        const reserve = createMemo(() => props.reserve);
        const room = createMemo(() => props.trail ? 'invisible ps-2 pe-4' : 'invisible ps-2');

        return h('div',
            {
                class: 'flex max-w-full flex-col gap-1 py-0.5',
                dir: () => locale.dir(),
                'data-file': () => file().id,
                'data-as': () => file().as
            },
            Show({
                get when() { return shown(); },
                fallback: () => h('div', { class: 'flex min-w-0 items-center gap-2.5' },
                    Show({
                        get when() { return ready(); },
                        fallback: () => Show({
                            get when() { return refused(); },
                            fallback: () => h('button',
                                {
                                    type: 'button',
                                    class: () => [
                                        'relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition-transform duration-150 active:scale-95 motion-reduce:transition-none',
                                        mine()
                                            ? 'bg-accent-ink text-accent-fill focus-visible:outline-accent-ink'
                                            : 'bg-accent-fill text-accent-ink'
                                    ].join(' '),
                                    'aria-label': () => label(),
                                    'aria-busy': () => loading() ? 'true' : undefined,
                                    'data-download': () => loading() ? 'loading' : 'idle',
                                    onClick: () => loads.toggle(props.message)
                                },
                                Icon({
                                    get name() { return loading() ? 'close' : 'download'; },
                                    get size() { return 18; }
                                }),
                                Show({
                                    get when() { return loading() || uploading(); },
                                    children: () => h('svg',
                                        {
                                            class: 'pointer-events-none absolute -inset-1 -rotate-90',
                                            viewBox: '0 0 48 48',
                                            'aria-hidden': 'true',
                                            'data-ring': true
                                        },
                                        h('circle',
                                            {
                                                cx: '24',
                                                cy: '24',
                                                r: '22.5',
                                                fill: 'none',
                                                stroke: 'currentColor',
                                                'stroke-opacity': '0.25',
                                                'stroke-width': '2.5'
                                            }
                                        ),
                                        h('circle',
                                            {
                                                cx: '24',
                                                cy: '24',
                                                r: '22.5',
                                                fill: 'none',
                                                stroke: 'currentColor',
                                                'stroke-width': '2.5',
                                                'stroke-linecap': 'round',
                                                pathLength: '100',
                                                'stroke-dasharray': '100',
                                                'stroke-dashoffset': () => 100 - Math.round((uploading() ? sending() ?? 0 : fraction()) * 100)
                                            }
                                        )
                                    )
                                })
                            ),
                            children: () => h('span',
                                {
                                    class: 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-danger-fill text-accent-ink',
                                    'aria-hidden': 'true',
                                    'data-refused': true
                                },
                                Icon({ name: 'alert', get size() { return 18; } })
                            )
                        }),
                        children: () => h('a',
                            {
                                'data-save': true,
                                href: () => url(),
                                download: () => file().name,
                                class: () => [
                                    'flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full',
                                    mine()
                                        ? 'bg-accent-ink text-accent-fill focus-visible:outline-accent-ink'
                                        : 'bg-accent-fill text-accent-ink'
                                ].join(' '),
                                'aria-label': () => locale.t('chat.file.save', { name: file().name })
                            },
                            Icon({ name: 'file', get size() { return 18; } })
                        )
                    }),
                    h('span', { class: 'flex min-w-0 flex-col' },
                        h('span',
                            {
                                class: 'max-w-56 truncate text-ui-sm font-semibold',
                                dir: 'auto',
                                title: () => file().name
                            },
                            () => middleOf(file().name)
                        ),
                        h('span',
                            {
                                class: () => [
                                    'flex items-center gap-1 text-ui-2xs tabular-nums',
                                    mine() ? 'text-accent-ink/75' : 'text-muted'
                                ].join(' ')
                            },
                            h('span', { 'data-size': true }, () => size()),
                            h('span', { 'aria-hidden': 'true' }, '·'),
                            h('span', {},
                                () =>
                                {
                                    const fileNow = file();
                                    return extensionOf(fileNow.name, fileNow.mime);
                                }
                            ),
                            h('span', { 'aria-hidden': 'true', class: () => `ms-auto ${ room() }` }, () => reserve())
                        )
                    )
                ),
                children: () => h('div',
                    {
                        class: () => [
                            'relative -mx-1.5 overflow-hidden rounded-[0.8rem] bg-black/20',
                            wide() ? 'w-72 max-w-full' : 'w-52 max-w-full'
                        ].join(' '),
                        style: () => `aspect-ratio: ${ ratio() }; max-height: 22rem`
                    },
                    MediaTile({ get message() { return props.message; } })
                )
            }),
            Show({
                get when() { return fault() !== null; },
                children: () => h('span',
                    {
                        class: () => [
                            'flex items-start gap-1 text-ui-2xs leading-snug',
                            alarming() ? 'text-danger' : mine() ? 'text-accent-ink/85' : 'text-muted'
                        ].join(' '),
                        role: () => alarming() ? 'alert' : 'status',
                        'data-fault': () => fault() ?? ''
                    },
                    h('span', { class: 'min-w-0 flex-1' },
                        () =>
                        {
                            const faultNow = fault();
                            return faultNow === null ? '' : locale.t(FILE_FAULTS[faultNow]);
                        },
                        Show({
                            get when() { return fault() === 'failed'; },
                            children: () => h('button',
                                {
                                    type: 'button',
                                    class: 'relative ms-1 cursor-pointer font-semibold underline-offset-2 hover:underline coarse:before:absolute coarse:before:-inset-x-1 coarse:before:-inset-y-3.5',
                                    onClick: () => loads.toggle(props.message)
                                },
                                () => locale.t('common.retry')
                            )
                        })
                    )
                )
            }),
            Show({
                get when() { return shown() && reserve() !== ''; },
                children: () => h('span', { class: 'flex min-h-3 text-ui-2xs leading-none', 'aria-hidden': 'true' },
                    h('span', { class: () => `ms-auto ${ room() }` }, () => reserve())
                )
            })
        );
    });
}
