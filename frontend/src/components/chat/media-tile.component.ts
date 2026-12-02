import { createMemo, h, Show, componentScope } from 'azerothjs';

import type { Message } from '../../data/chat.ts';
import Icon from '../../shared/icons/icon.component.ts';
import { plainOf } from '../../lib/markdown.ts';
import { openViewer } from '../../lib/media-viewer.ts';
import { useChat } from '../../stores/chat.store.ts';
import { useFileLoads } from '../../stores/file-loads.store.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import { FILE_FAULTS, thumbOf } from './file-parts.ts';
import { sizeSaid, voiceClock } from './gist.ts';
import LazyMediaPlayer from './lazy-media-player.component.ts';

/**
 * A photo or a video as it stands in its place, filling whatever box it is given: alone in its bubble
 * at its own proportions, or one of an album's tiles. Its thumb, blurred, with how large it is (and a
 * video how long) until it is pressed; a ring fills as it comes (a second press stops it); come, a
 * photo is shown, a press opening it in the viewer, and a video plays where it is, its corner opening
 * it there. An album's tile is too small for a video's controls: it shows the video's first picture and
 * its length, and a press plays it in the viewer. It says a video's length and nothing more, because a
 * third of a phone's bubble cannot hold a size in every language, and the line under the album says
 * what they come to.
 */
export default function MediaTile(props: { message: Message; inAlbum?: boolean })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const chat = useChat();
        const loads = useFileLoads();
        const file = createMemo(() => props.message.file!);
        const photo = createMemo(() => file().as === 'photo');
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
        const stuck = createMemo(() =>
        {
            const faultNow = fault();
            return faultNow !== null && faultNow !== 'failed';
        });
        const url = createMemo(() =>
        {
            const stateNow = state();
            return stateNow !== null && stateNow.at === 'ready' ? stateNow.url : '';
        });
        const size = createMemo(() => sizeSaid(file().bytes, locale));
        const length = createMemo(() =>
        {
            const fileNow = file();
            return fileNow.ms === undefined ? '' : voiceClock(Math.round(fileNow.ms / 1000), locale.n);
        });
        const meta = createMemo(() =>
        {
            const lengthNow = length();
            const sizeNow = size();
            return file().as === 'video' && lengthNow !== '' ? `${ lengthNow } · ${ sizeNow }` : sizeNow;
        });
        const tiled = createMemo(() => props.inAlbum === true);
        const marked = createMemo(() => tiled() ? length() !== '' : !ready());
        const mark = createMemo(() => tiled() ? length() : meta());
        const opening = createMemo(() => locale.t('chat.video.open'));
        const sending = createMemo(() => chat.uploadOf(props.message.id));
        const uploading = createMemo(() => sending() !== null);
        const thumb = createMemo(() => thumbOf(file().thumb));
        const label = createMemo(() => { const faultNow = fault(); return faultNow === null || faultNow === 'failed'
            ? (loading() ? locale.t('chat.file.cancel') : locale.t('chat.file.download', { name: file().name, size: size() }))
            : locale.t(FILE_FAULTS[faultNow]); });
        /** What the video is called to a screen reader: its caption as a quote says it, or that it is a video. */
        const named = createMemo(() => props.message.text.trim() === '' ? locale.t('chat.video.label') : plainOf(locale.text(props.message.text), locale.t('chat.spoilerPreview')));

        return h('div',
            {
                class: 'absolute inset-0',
                'data-tile': () => file().id,
                'data-as': () => file().as,
                'data-fault': () => fault() ?? undefined
            },
            Show({
                get when() { return thumb() !== null && !ready(); },
                children: () => h('img',
                    {
                        alt: '',
                        class: 'absolute inset-0 h-full w-full scale-110 object-cover blur-md',
                        'aria-hidden': 'true',
                        src: () => thumb() ?? ''
                    }
                )
            }),
            Show({
                get when() { return ready() && photo(); },
                children: () => h('button',
                    {
                        type: 'button',
                        class: 'absolute inset-0 cursor-zoom-in',
                        'aria-label': () => locale.t('chat.file.open'),
                        onClick: () => void openViewer(props.message)
                    },
                    h('img',
                        {
                            class: 'h-full w-full object-cover',
                            draggable: 'false',
                            src: () => url(),
                            alt: () => props.message.text === '' ? file().name : props.message.text
                        }
                    )
                )
            }),
            Show({
                get when() { return ready() && !photo() && !tiled(); },
                children: () => LazyMediaPlayer({
                    get url() { return url(); },
                    get label() { return named(); },
                    get ms() { return file().ms; },
                    onOpen: (from, playing) => void openViewer(props.message, { from, playing })
                })
            }),
            Show({
                get when() { return ready() && !photo() && tiled(); },
                children: () => h('button',
                    {
                        type: 'button',
                        class: 'absolute inset-0 cursor-pointer bg-black',
                        'data-poster': true,
                        'aria-label': () => opening(),
                        onClick: () => void openViewer(props.message, { from: 0, playing: true })
                    },
                    h('video',
                        {
                            muted: true,
                            playsinline: true,
                            preload: 'metadata',
                            class: 'pointer-events-none h-full w-full object-cover',
                            'aria-hidden': 'true',
                            tabindex: '-1',
                            src: () => url()
                        }
                    ),
                    h('span', { class: 'pointer-events-none absolute inset-0 flex items-center justify-center' },
                        h('span',
                            {
                                class: 'flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm'
                            },
                            Icon({ name: 'play', get size() { return 18; } })
                        )
                    )
                )
            }),
            Show({
                get when() { return !ready(); },
                children: () => h('span', { class: 'absolute inset-0 flex items-center justify-center' },
                    h('button',
                        {
                            type: 'button',
                            class: 'relative flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-transform duration-150 active:scale-95 motion-reduce:transition-none',
                            'aria-label': () => label(),
                            'aria-busy': () => loading() ? 'true' : undefined,
                            'data-download': () => loading() ? 'loading' : 'idle',
                            disabled: () => stuck(),
                            onClick: () => loads.toggle(props.message)
                        },
                        Icon({
                            get name() { return stuck() ? 'alert' : loading() ? 'close' : 'download'; },
                            get size() { return 20; }
                        }),
                        Show({
                            get when() { return loading() || uploading(); },
                            children: () => h('svg',
                                {
                                    class: 'pointer-events-none absolute -inset-0.5 -rotate-90',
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
                                        stroke: 'white',
                                        'stroke-opacity': '0.3',
                                        'stroke-width': '2.5'
                                    }
                                ),
                                h('circle',
                                    {
                                        cx: '24',
                                        cy: '24',
                                        r: '22.5',
                                        fill: 'none',
                                        stroke: 'white',
                                        'stroke-width': '2.5',
                                        'stroke-linecap': 'round',
                                        pathLength: '100',
                                        'stroke-dasharray': '100',
                                        'stroke-dashoffset': () => 100 - Math.round((uploading() ? sending() ?? 0 : fraction()) * 100)
                                    }
                                )
                            )
                        })
                    )
                )
            }),
            Show({
                get when() { return marked(); },
                children: () => h('span',
                    {
                        class: 'pointer-events-none absolute start-1.5 top-1.5 flex items-center gap-1 whitespace-nowrap rounded-full bg-black/55 px-2 py-0.5 text-ui-2xs font-medium tabular-nums text-white backdrop-blur-sm',
                        'data-size': true
                    },
                    Show({
                        get when() { return !photo(); },
                        children: () => Icon({ name: 'film', get size() { return 12; } })
                    }),
                    () => mark()
                )
            })
        );
    });
}
