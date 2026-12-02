import { createMemo, h, Show, componentScope } from 'azerothjs';

import type { Message } from '../data/chat.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { plainOf } from '../lib/markdown.ts';
import type { Size } from '../../../shared/lib/zoom.ts';
import { useFileLoads } from '../stores/file-loads.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { FILE_FAULTS, thumbOf } from './file-parts.ts';
import LazyMediaPlayer from './lazy-media-player.component.ts';

/**
 * The photo or the video the viewer shows, drawn whole at the size the viewer gives it and moved as
 * it says: the original once it has come, the video with its player large; until then its thumb,
 * blurred, with how much has come, or why it cannot come and Try again.
 */
export default function ViewerMedia(props: {
    message: Message;
    size: Size;
    transform: string;

    /** A video carried on from its bubble: where it was, and whether it was playing. */
    from?: number;
    playing?: boolean;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const loads = useFileLoads();
        const file = createMemo(() => props.message.file!);
        const photo = createMemo(() => file().as === 'photo');
        const state = createMemo(() => loads.stateOf(props.message));
        const url = createMemo(() =>
        {
            const stateNow = state();
            return stateNow !== null && stateNow.at === 'ready' ? stateNow.url : '';
        });
        const ready = createMemo(() => url() !== '');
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
        const faulted = createMemo(() => fault() !== null);
        const retry = createMemo(() => fault() === 'failed');
        const thumb = createMemo(() => thumbOf(file().thumb));
        const blurred = createMemo(() => thumb() !== null);
        const named = createMemo(() => props.message.text.trim() === ''
            ? (photo() ? locale.t('chat.viewer.photo') : locale.t('chat.video.label'))
            : plainOf(locale.text(props.message.text), locale.t('chat.spoilerPreview')));
        const failure = createMemo(() =>
        {
            const faultNow = fault();
            return faultNow === null ? '' : locale.t(FILE_FAULTS[faultNow]);
        });
        const retrying = createMemo(() => locale.t('common.retry'));
        const coming = createMemo(() => locale.t('chat.viewer.coming', { percent: locale.n(fraction(), { style: 'percent' }) }));

        return h('div',
            {
                class: 'absolute left-1/2 top-1/2 [translate:-50%_-50%]',
                style: () => `width: ${ props.size.w }px; height: ${ props.size.h }px; transform: ${ props.transform }`,
                'data-media': () => file().id
            },
            Show({
                get when() { return ready() && photo(); },
                children: () => h('img',
                    {
                        draggable: 'false',
                        class: 'h-full w-full select-none object-contain',
                        'data-original': true,
                        src: () => url(),
                        alt: () => named()
                    }
                )
            }),
            Show({
                get when() { return ready() && !photo(); },
                children: () => LazyMediaPlayer({
                    get url() { return url(); },
                    get label() { return named(); },
                    get ms() { return file().ms; },
                    large: true,
                    get from() { return props.from; },
                    get playing() { return props.playing; }
                })
            }),
            Show({
                get when() { return !ready(); },
                children: () => h('span', { class: 'absolute inset-0 overflow-hidden' },
                    Show({
                        get when() { return blurred(); },
                        children: () => h('img',
                            {
                                alt: '',
                                class: 'absolute inset-0 h-full w-full scale-105 object-cover blur-xl',
                                'aria-hidden': 'true',
                                src: () => thumb() ?? ''
                            }
                        )
                    }),
                    h('span', { class: 'absolute inset-0 flex items-center justify-center p-4' },
                        Show({
                            get when() { return faulted(); },
                            fallback: () => h('span',
                                {
                                    class: 'flex flex-col items-center gap-2 rounded-tile bg-black/55 px-4 py-3 text-ui-xs font-medium tabular-nums text-white',
                                    role: 'status',
                                    'data-coming': true
                                },
                                h('span', { class: 'h-1 w-32 overflow-hidden rounded-full bg-white/30' },
                                    h('span',
                                        {
                                            class: 'block h-full rounded-full bg-white',
                                            style: () => `width: ${ (fraction() * 100).toFixed(1) }%`
                                        }
                                    )
                                ),
                                () => coming()
                            ),
                            children: () => h('span',
                                {
                                    class: 'flex max-w-xs flex-col items-center gap-2 rounded-tile bg-black/70 px-4 py-3 text-center text-ui-sm text-white',
                                    role: 'alert',
                                    'data-fault': () => fault() ?? ''
                                },
                                Icon({ name: 'alert', get size() { return 20; } }),
                                () => failure(),
                                Show({
                                    get when() { return retry(); },
                                    children: () => h('button',
                                        {
                                            type: 'button',
                                            class: 'cursor-pointer rounded-full px-3 py-1 font-semibold underline-offset-2 hover:underline coarse:min-h-11',
                                            'data-retry': true,
                                            onClick: () => loads.toggle(props.message)
                                        },
                                        () => retrying()
                                    )
                                })
                            )
                        })
                    )
                )
            })
        );
    });
}
