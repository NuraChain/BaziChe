import { untrack, createSignal, createEffect, createMemo, h, Show, For, componentScope } from 'azerothjs';

import type { Message } from '../data/chat.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import type { MediaKind } from '../../../../../backend/src/contract.ts';
import { openViewer } from '../lib/media-viewer.ts';
import { fold } from '../../../shared/lib/search.service.ts';
import { useChat } from '../stores/chat.store.ts';
import { useFileLoads } from '../stores/file-loads.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import LoadMore from '../../../shared/ui/load-more.component.ts';
import SearchInput from '../../../shared/ui/search-input.component.ts';
import SheetHeader from '../../../shared/ui/sheet-header.component.ts';
import Spinner from '../../../shared/ui/spinner.component.ts';
import Tabs from '../../../shared/ui/tabs.component.ts';
import FileNote from './file-note.component.ts';
import { thumbOf } from './file-parts.ts';
import { voiceClock } from './gist.ts';
import LazyVoiceNote from './lazy-voice-note.component.ts';

/** One of the gallery's lists as read so far: what came, where the next page starts, and how the last read went. */
interface Listed
{
    items: Message[];
    cursor?: string;
    read: boolean;
    busy: boolean;
    failure: unknown;
}

const blank = (): Listed => ({ items: [], read: false, busy: false, failure: null });

/**
 * A conversation's photos and videos, its files and its voice messages (MS-D25), each newest first,
 * fifty a page from the same sealed rows the thread reads, so each is opened here and nothing about
 * it is told to the server. A photo or a video opens the viewer, which walks the gallery; a file is
 * fetched and saved where it stands, and found by its name among the files read so far; a voice
 * message plays where it stands.
 */
export default function Gallery(props: OverlayProps & { conversationId: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const chat = useChat();
        const loads = useFileLoads();
        const people = usePeople();
        const [kind, setKind] = createSignal('media' as MediaKind);
        const [lists, setLists] = createSignal({ media: blank(), files: blank(), voice: blank() } as Record<MediaKind, Listed>);
        const [words, setWords] = createSignal('');
        const read = async (which: MediaKind, more: boolean) =>
        {
            const now = untrack(() => lists()[which]);

            if (now.busy)
            {
                return;
            }

            setLists.set({ ...lists(), [which]: { ...now, busy: true, failure: null } });

            try
            {
                const page = await chat.media(props.conversationId, which, more ? now.cursor : undefined);
                const before = untrack(() => lists()[which]);

                setLists.set({ ...lists(), [which]: { items: more ? [ ...before.items, ...page.messages ] : page.messages, cursor: page.cursor, read: true, busy: false, failure: null } });
            }
            catch (error)
            {
                setLists.set({ ...lists(), [which]: { ...untrack(() => lists()[which]), busy: false, failure: error } });
            }
        };
        createEffect(() => {
            const which = kind();

            if (!untrack(() => { const listsNow = lists(); return listsNow[which].read || listsNow[which].busy; }))
            {
                void read(which, false);
            }
        });
        const shown = createMemo(() => lists()[kind()]);
        const media = createMemo(() => lists().media.items.filter((one) => one.file !== undefined && one.file.as !== 'file'));
        const files = createMemo(() => lists().files.items.filter((one) => one.file?.as === 'file'));
        const found = createMemo(() =>
        {
            const filesNow = files();
            return words().trim() === ''
                ? filesNow
                : filesNow.filter((one) => fold(one.file?.name ?? '').includes(fold(words().trim())));
        });
        const voices = createMemo(() => lists().voice.items.filter((one) => one.voice !== undefined));
        const reading = createMemo(() =>
        {
            const shownNow = shown();
            return !shownNow.read && shownNow.failure === null;
        });
        const failed = createMemo(() =>
        {
            const shownNow = shown();
            return shownNow.failure !== null && shownNow.items.length === 0;
        });
        const older = createMemo(() =>
        {
            const shownNow = shown();
            return shownNow.cursor !== undefined && shownNow.failure === null;
        });
        const empty = createMemo(() =>
        {
            const kindNow = kind();
            return shown().read && (kindNow === 'media' ? media().length === 0 : (kindNow === 'files' ? files().length === 0 : voices().length === 0));
        });
        const emptySaid = createMemo(() =>
        {
            const kindNow = kind();
            return locale.t(
                kindNow === 'media'
                    ? 'chat.gallery.emptyMedia'
                    : kindNow === 'files' ? 'chat.gallery.emptyFiles' : 'chat.gallery.emptyVoice'
            );
        });
        const missed = createMemo(() => kind() === 'files' && words().trim() !== '' && files().length > 0 && found().length === 0);
        const searchable = createMemo(() => kind() === 'files' && files().length > 0);
        const showsMedia = createMemo(() => kind() === 'media' && media().length > 0);
        const showsFiles = createMemo(() => kind() === 'files' && found().length > 0);
        const showsVoices = createMemo(() => kind() === 'voice' && voices().length > 0);
        const tabs = createMemo(() => [
            { id: 'media', label: locale.t('chat.gallery.media') },
            { id: 'files', label: locale.t('chat.gallery.files') },
            { id: 'voice', label: locale.t('chat.gallery.voice') }
        ]);
        /** The viewer walks the gallery's photos and videos, and reads its next page when the reader steps back past the oldest. */
        const walk = () => ({
            list: () => media(),
            ...(untrack(() => lists().media.cursor) === undefined ? {} : {
                older: async () =>
                {
                    await read('media', true);

                    return untrack(() => lists().media.cursor) !== undefined;
                }
            })
        });

        const who = (one: Message) => people.byHandle(one.from)?.displayName ?? one.from;

        const when = (one: Message) => locale.date(one.at, { dateStyle: 'medium' });

        return h('div', { class: 'flex max-h-[85dvh] flex-col gap-3 p-5', 'data-gallery': true },
            SheetHeader({ get title() { return locale.t('chat.gallery.title'); }, onClose: () => props.close() }),
            Tabs({
                get items() { return tabs(); },
                get value() { return kind(); },
                get label() { return locale.t('chat.gallery.title'); },
                onChange: (id: string) => setKind.set(id as MediaKind)
            }),
            Show({
                get when() { return searchable(); },
                children: () => h('div', { class: 'flex flex-col gap-1' },
                    SearchInput({
                        get value() { return words(); },
                        onInput: (value: string) => setWords.set(value),
                        get placeholder() { return locale.t('chat.gallery.search'); },
                        get label() { return locale.t('chat.gallery.search'); }
                    }),
                    h('span', { class: 'text-ui-2xs text-faint' }, () => locale.t('chat.gallery.searchHint'))
                )
            }),
            h('div', { class: 'min-h-24 overflow-y-auto overscroll-contain', 'data-shelf': () => kind() },
                Show({
                    get when() { return reading(); },
                    children: () => h('span',
                        { class: 'flex items-center justify-center gap-2 p-6 text-ui-sm text-muted', role: 'status' },
                        Spinner({ get size() { return 18; } }),
                        () => locale.t('common.loading')
                    )
                }),
                Show({
                    get when() { return failed(); },
                    children: () => ErrorState({
                        compact: true,
                        get error() { return shown().failure; },
                        onRetry: () => void read(kind(), false)
                    })
                }),
                Show({
                    get when() { return empty(); },
                    children: () => h('p', { class: 'p-6 text-center text-ui-sm text-muted', 'data-shelf-empty': true },
                        () => emptySaid()
                    )
                }),
                Show({
                    get when() { return showsMedia(); },
                    children: () => h('ul',
                        {
                            class: 'grid grid-cols-3 gap-1 @sm:grid-cols-4',
                            'aria-label': () => locale.t('chat.gallery.media')
                        },
                        For({
                            get each() { return media(); },
                            key: (one) => one.id,
                            children: (one) => h('li', { class: 'relative aspect-square overflow-hidden rounded-tile bg-black/20' },
                                h('button',
                                    {
                                        type: 'button',
                                        class: 'absolute inset-0 cursor-pointer',
                                        'aria-label': () =>
                                        {
                                            const oneNow = one();
                                            return locale.t(
                                                oneNow.file?.as === 'video'
                                                    ? 'chat.gallery.video'
                                                    : 'chat.gallery.photo',
                                                { who: who(oneNow), when: when(oneNow) }
                                            );
                                        },
                                        onClick: () => void openViewer(one(), undefined, walk()),
                                        'data-shelf-item': () => one().id
                                    },
                                    h('img',
                                        {
                                            alt: '',
                                            draggable: 'false',
                                            src: () =>
                                            {
                                                const state = loads.stateOf(one());
                                                return state !== null && state.at === 'ready' && one().file?.as === 'photo'
                                                    ? state.url
                                                    : thumbOf(one().file?.thumb) ?? '';
                                            },
                                            class: () =>
                                            {
                                                const oneNow = one();
                                                return [
                                                    'h-full w-full object-cover',
                                                    loads.stateOf(oneNow)?.at === 'ready' && oneNow.file?.as === 'photo'
                                                        ? ''
                                                        : 'scale-110 blur-sm'
                                                ].join(' ');
                                            }
                                        }
                                    ),
                                    Show({
                                        get when() { return one().file?.as === 'video'; },
                                        children: () => h('span',
                                            {
                                                class: 'pointer-events-none absolute end-1 top-1 flex items-center gap-0.5 rounded-full bg-black/55 px-1.5 py-0.5 text-ui-2xs font-medium tabular-nums text-white'
                                            },
                                            Icon({ name: 'film', get size() { return 11; } }),
                                            () =>
                                            {
                                                const oneNow = one();
                                                return oneNow.file?.ms === undefined
                                                    ? ''
                                                    : voiceClock(Math.round(oneNow.file.ms / 1000), locale.n);
                                            }
                                        )
                                    })
                                )
                            )
                        })
                    )
                }),
                Show({
                    get when() { return showsFiles(); },
                    children: () => h('ul',
                        {
                            class: 'flex flex-col divide-y divide-line',
                            'aria-label': () => locale.t('chat.gallery.files')
                        },
                        For({
                            get each() { return found(); },
                            key: (one) => one.id,
                            children: (one) => h('li', { class: 'flex flex-col gap-0.5 py-2', 'data-shelf-item': () => one().id },
                                FileNote({
                                    get message() { return one(); },
                                    get mine() { return false; },
                                    reserve: '',
                                    get trail() { return false; }
                                }),
                                h('span', { class: 'text-ui-2xs text-faint', dir: 'auto' },
                                    () => who(one()),
                                    ' · ',
                                    () => when(one())
                                )
                            )
                        })
                    )
                }),
                Show({
                    get when() { return missed(); },
                    children: () => h('p', { class: 'p-4 text-center text-ui-sm text-muted', 'data-shelf-missed': true },
                        () => locale.t('chat.gallery.none')
                    )
                }),
                Show({
                    get when() { return showsVoices(); },
                    children: () => h('ul',
                        {
                            class: 'flex flex-col divide-y divide-line',
                            'aria-label': () => locale.t('chat.gallery.voice')
                        },
                        For({
                            get each() { return voices(); },
                            key: (one) => one.id,
                            children: (one) => h('li', { class: 'flex flex-col gap-0.5 py-2', 'data-shelf-item': () => one().id },
                                LazyVoiceNote({
                                    get message() { return one(); },
                                    get mine() { return false; },
                                    reserve: '',
                                    get trail() { return false; }
                                }),
                                h('span', { class: 'text-ui-2xs text-faint', dir: 'auto' },
                                    () => who(one()),
                                    ' · ',
                                    () => when(one())
                                )
                            )
                        })
                    )
                }),
                Show({
                    get when() { return older(); },
                    children: () => LoadMore({
                        get label() { return locale.t('chat.gallery.older'); },
                        get loading() { return shown().busy; },
                        onMore: () => void read(kind(), true)
                    })
                })
            )
        );
    });
}
