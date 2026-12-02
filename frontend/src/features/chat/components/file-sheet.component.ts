import { createSignal, createMemo, onMount, h, Show, For, componentScope } from 'azerothjs';

import type { FileDraft } from '../data/chat.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { FILE_ALBUM_LEAST, FILE_ALBUM_MOST, FILE_CAPTION_MOST, FILE_MOST } from '../../../../../backend/src/contract.ts';
import { judgeFile, type FileRefusal } from '../lib/file-kind.ts';
import { mostOf, overUnread, prepare, showable, tooLarge } from '../lib/file-prepare.ts';
import { createLongPress } from '../../../shared/lib/press.ts';
import { boxAt, moved } from '../../../shared/lib/reorder.ts';
import { useChat } from '../stores/chat.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import Button from '../../../shared/ui/button.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import SheetHeader from '../../../shared/ui/sheet-header.component.ts';
import Spinner from '../../../shared/ui/spinner.component.ts';
import Toggle from '../../../shared/ui/switch.component.ts';
import TextArea from '../../../shared/ui/text-area.component.ts';
import { thumbOf } from './file-parts.ts';
import { sizeSaid } from './gist.ts';

/** One thing chosen to go, as it is got ready. */
interface Chosen
{
    key: number;
    file: File;
    draft: FileDraft | null;
    preparing: boolean;
    unreadable: boolean;
    refused: FileRefusal | null;
    preview: string;
}

/** Why something chosen cannot go: not read at all, a kind of file that never goes, or too large (said without reading it where it can be). */
const faultOf = (one: Chosen, asFile: boolean) =>
{
    if (one.preparing)
    {
        return null;
    }

    if (one.unreadable)
    {
        return 'unreadable';
    }

    if (one.refused !== null)
    {
        return 'refused';
    }

    return overUnread(one.file, asFile) || one.draft === null || tooLarge(one.draft) ? 'large' : null;
};

/** Why a file read from its bytes may not go: only what goes as a file is asked, since a photo is drawn again and a video plays. */
const refusalOf = (draft: FileDraft) =>
{
    const verdict = draft.as === 'file' ? judgeFile(draft.plain, draft.name) : null;

    return verdict === null || verdict.goes ? null : verdict.why;
};

/** What a chosen thing will likely go as before it is ready, from what the picker says it is. */
const guessOf = (file: File, asFile: boolean) => (asFile || !showable(file) ? 'file' : (file.type.startsWith('video/') ? 'video' : 'photo'));

/**
 * What is about to be sent: one thing large, or up to ten as tiles, each removable; how large each is,
 * "Send as a file" for photos and videos, and the caption, which starts as whatever the composer held.
 * Photos and videos chosen together go as one album and files one message each after it, the caption
 * on what goes last (MS-D46, MS-D48). Anything that cannot go is said at once and Send is off until it
 * is removed; nothing is read that need not be.
 */
export default function FileSheet(props: OverlayProps & {
    room: string;
    files: readonly File[];
    caption: string;

    /** The composer's words became the caption: it empties once what was chosen has gone. */
    onSent: () => void;

    /** Where each goes instead of the room's thread: a channel posts them one at a time. */
    onSend?: (draft: FileDraft, caption: string) => Promise<void>;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const chat = useChat();
        const [asFile, setAsFile] = createSignal(false);
        const [chosen, setChosen] = createSignal(props.files.slice(0, FILE_ALBUM_MOST).map((file, at): Chosen => ({ key: at, file, draft: null, preparing: true, unreadable: false, refused: null, preview: '' })));
        const [caption, setCaption] = createSignal(props.caption.slice(0, FILE_CAPTION_MOST));
        const [sending, setSending] = createSignal(false);
        let asked = 0;
        const single = createMemo(() => chosen().length === 1);
        const first = createMemo(() =>
        {
            const chosenNow = chosen();
            return chosenNow.length === 0 ? null : chosenNow[0];
        });
        const firstDraft = createMemo(() => first()?.draft ?? null);
        const left = createMemo(() => props.files.length > FILE_ALBUM_MOST);
        const choosable = createMemo(() => chosen().some((one) => showable(one.file)));
        const preparing = createMemo(() => chosen().some((one) => one.preparing));
        const stuck = createMemo(() => chosen().some((one) => faultOf(one, asFile()) !== null));
        const ready = createMemo(() => chosen().length > 0 && !preparing() && !stuck() && !sending());
        const kinds = createMemo(() => new Set(chosen().map((one) => one.draft?.as ?? guessOf(one.file, asFile()))));
        const title = createMemo(() => (() =>
        {
            if (single())
            {
                const as = firstDraft()?.as ?? (first() === null ? 'file' : guessOf(first()!.file, asFile()));

                return locale.t(as === 'photo' ? 'chat.attach.title.photo' : (as === 'video' ? 'chat.attach.title.video' : 'chat.attach.title.file'));
            }

            if (kinds().has('file'))
            {
                return locale.t(kinds().size === 1 ? 'chat.attach.title.files' : 'chat.attach.title.items', { count: chosen().length });
            }

            return locale.t(kinds().size > 1 ? 'chat.albumGist.both' : (kinds().has('video') ? 'chat.albumGist.video' : 'chat.albumGist.photo'), { count: chosen().length });
        })());
        /** What each photo and video chosen goes as unless the switch says files: what the words under the switch are about. */
        const media = createMemo(() => chosen().filter((one) => showable(one.file)).map((one) => guessOf(one.file, false)));
        const hint = createMemo(() => (() =>
        {
            const videos = media().filter((as) => as === 'video').length;

            if (media().length <= 1)
            {
                return locale.t(videos === 1 ? 'chat.attach.videoHint' : 'chat.attach.photoHint');
            }

            return locale.t(videos === 0 ? 'chat.attach.photosHint' : (videos === media().length ? 'chat.attach.videosHint' : 'chat.attach.mixedHint'));
        })());
        const size = createMemo(() => sizeSaid(firstDraft()?.plain.byteLength ?? first()?.file.size ?? 0, locale));
        const most = createMemo(() =>
        {
            const firstDraftNow = firstDraft();
            return sizeSaid(firstDraftNow === null ? FILE_MOST : mostOf(firstDraftNow), locale);
        });
        const over = createMemo(() =>
        {
            const firstNow = first();
            return firstNow !== null && faultOf(firstNow, asFile()) === 'large';
        });
        const unreadable = createMemo(() =>
        {
            const firstNow = first();
            return firstNow !== null && faultOf(firstNow, asFile()) === 'unreadable';
        });
        /** Each reason something chosen may not go, said once however many it holds back. */
        const reasons = createMemo(() => [...new Set(chosen().flatMap((one) => (one.refused === null ? [] : [ one.refused ])))].map((why) => locale.t(`chat.attach.refused.${ why }`)));
        const stuckSaid = createMemo(() => [ locale.t('chat.attach.cannotGo'), ...reasons() ].join(' '));
        const refusalSaid = createMemo(() => single() ? (reasons()[0] ?? '') : '');
        const preview = createMemo(() => first()?.preview ?? '');
        const release = (preview: string) =>
        {
            if (preview !== '')
            {
                URL.revokeObjectURL(preview);
            }
        };

        /** Each chosen thing got ready in turn, as a photo, a video or a file, or as a file whatever it is. */
        const make = async (file: boolean) =>
        {
            asked += 1;

            const mine = asked;

            for (const one of chosen())
            {
                release(one.preview);
            }

            setChosen.set(chosen().map((one) => ({ ...one, draft: null, preparing: true, unreadable: false, refused: null, preview: '' })));

            for (const { key, file: picked } of chosen())
            {
                if (!chosen().some((one) => one.key === key))
                {
                    continue;
                }

                let next: Partial<Chosen> = { preparing: false };

                if (!overUnread(picked, file))
                {
                    try
                    {
                        const draft = await prepare(picked, file);

                        next = {
                            draft,
                            preparing: false,
                            refused: refusalOf(draft),
                            preview: draft.as === 'photo' ? URL.createObjectURL(new Blob([draft.plain as BlobPart], { type: draft.mime })) : ''
                        };
                    }
                    catch
                    {
                        next = { preparing: false, unreadable: true };
                    }
                }

                if (mine !== asked)
                {
                    release(next.preview ?? '');
                    return;
                }

                if (!chosen().some((one) => one.key === key))
                {
                    release(next.preview ?? '');
                    continue;
                }

                setChosen.set(chosen().map((one) => (one.key === key ? { ...one, ...next } : one)));
            }
        };
        onMount(() => {
            void make(false);

            return () =>
            {
                asked += 1;

                for (const one of chosen())
                {
                    release(one.preview);
                }
            };
        });
        const toggle = (checked: boolean) =>
        {
            setAsFile.set(checked);
            void make(checked);
        };

        const remove = (key: number) =>
        {
            release(chosen().find((one) => one.key === key)?.preview ?? '');
            setChosen.set(chosen().filter((one) => one.key !== key));
        };

        /** The tile being carried to another place, the one it is over, and how far it has gone from where it was taken. */
        const [lifted, setLifted] = createSignal(null as number | null);
        const [aimed, setAimed] = createSignal(null as number | null);
        const [carried, setCarried] = createSignal({ x: 0, y: 0 });
        /** The last move, said to a screen reader. */
        const [movedSaid, setMovedSaid] = createSignal('');
        let grid: HTMLElement | null = null;

        const gesture = { key: -1, pointer: -1, x: 0, y: 0, touch: false };

        const keyOf = (target: EventTarget | null) => Number((target instanceof Element ? target.closest<HTMLElement>('[data-item]') : null)?.dataset.item ?? -1);

        const place = (key: number, to: number) =>
        {
            const from = chosen().findIndex((one) => one.key === key);

            if (from < 0 || to < 0 || to >= chosen().length)
            {
                return;
            }

            setChosen.set(moved(chosen(), from, to));
            setMovedSaid.set(locale.t('chat.attach.moved', { place: to + 1, count: chosen().length }));
        };

        const lift = () =>
        {
            setLifted.set(gesture.key);
            setAimed.set(null);
            setCarried.set({ x: 0, y: 0 });
            grid?.setPointerCapture?.(gesture.pointer);
        };

        /** A finger lifts a tile once it is held still, so a finger that moves at once scrolls the sheet. */
        const press = createLongPress({ delay: 300, slop: 8, onPress: lift });

        const drop = (event: PointerEvent, placing: boolean) =>
        {
            if (event.pointerId !== gesture.pointer)
            {
                return;
            }

            press.cancel();

            if (placing && lifted() !== null && aimed() !== null)
            {
                const target = aimed();

                place(lifted()!, chosen().findIndex((one) => one.key === target));
            }

            setLifted.set(null);
            setAimed.set(null);
            gesture.pointer = -1;
        };

        const down = (event: PointerEvent) =>
        {
            const key = keyOf(event.target);

            if (key < 0 || !event.isPrimary || event.button !== 0 || sending() || (event.target as Element).closest('[data-remove]') !== null)
            {
                return;
            }

            Object.assign(gesture, { key, pointer: event.pointerId, x: event.clientX, y: event.clientY, touch: event.pointerType !== 'mouse' });

            if (gesture.touch)
            {
                press.start(event.clientX, event.clientY);
            }
        };

        const move = (event: PointerEvent) =>
        {
            if (event.pointerId !== gesture.pointer)
            {
                return;
            }

            if (lifted() === null)
            {
                if (gesture.touch)
                {
                    press.move(event.clientX, event.clientY);
                    return;
                }

                if (Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) < 6)
                {
                    return;
                }

                lift();
            }

            const others = grid === null ? [] : [...grid.querySelectorAll<HTMLElement>('[data-item]')].filter((tile) => Number(tile.dataset.item) !== lifted());
            const over = boxAt(others.map((tile) => tile.getBoundingClientRect()), event.clientX, event.clientY);

            setCarried.set({ x: event.clientX - gesture.x, y: event.clientY - gesture.y });
            setAimed.set(over < 0 ? null : Number(others[over].dataset.item));
        };

        /** Ctrl or Cmd with an arrow moves the tile that holds the keyboard one place, the way the page reads. */
        const shift = (event: KeyboardEvent) =>
        {
            const key = keyOf(event.target);
            const later = locale.dir() === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
            const earlier = locale.dir() === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
            const step = event.key === later || event.key === 'ArrowDown' ? 1 : (event.key === earlier || event.key === 'ArrowUp' ? -1 : 0);

            if (key < 0 || step === 0 || !(event.ctrlKey || event.metaKey))
            {
                return;
            }

            event.preventDefault();
            place(key, chosen().findIndex((one) => one.key === key) + step);
        };

        /**
         * What was chosen, sent: photos and videos together as an album (one alone as itself), then each
         * file as a message of its own, the caption on what goes last. A channel posts each on its own.
         */
        const post = async (drafts: readonly FileDraft[], words: string) =>
        {
            if (props.onSend !== undefined)
            {
                for (const [at, draft] of drafts.entries())
                {
                    await props.onSend(draft, at === drafts.length - 1 ? words : '');
                }
                return;
            }

            const shown = drafts.filter((one) => one.as !== 'file');
            const filed = drafts.filter((one) => one.as === 'file');
            const sends: Promise<void>[] = [];

            if (shown.length >= FILE_ALBUM_LEAST)
            {
                sends.push(chat.sendAlbum(props.room, shown, filed.length === 0 ? words : ''));
            }
            else if (shown.length === 1)
            {
                sends.push(chat.sendFile(props.room, shown[0], filed.length === 0 ? words : ''));
            }

            for (const [at, one] of filed.entries())
            {
                sends.push(chat.sendFile(props.room, one, at === filed.length - 1 ? words : ''));
            }

            await Promise.all(sends);
        };

        const send = () =>
        {
            const drafts = chosen().flatMap((one) => (one.draft === null ? [] : [one.draft]));

            if (!ready() || drafts.length !== chosen().length)
            {
                return;
            }

            setSending.set(true);
            props.onSent();
            props.close(true);
            void post(drafts, caption()).catch(() => undefined);
        };

        return h('div', { class: 'flex flex-col gap-4 p-5', 'data-file-sheet': true },
            SheetHeader({ get title() { return title(); }, onClose: () => props.close() }),
            Show({
                get when() { return single(); },
                fallback: () => h('div', { class: 'flex flex-col gap-2' },
                    h('ul',
                        {
                            class: 'grid select-none grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-1.5',
                            'data-chosen': true,
                            ref: (element: HTMLUListElement) =>
                            {
                                grid = element;
                                element.addEventListener('touchmove', (event) =>
                                {
                                    if (lifted() !== null)
                                    {
                                        event.preventDefault();
                                    }
                                }, { passive: false });
                            },
                            'aria-label': () => title(),
                            onPointerdown: down,
                            onPointermove: move,
                            onPointerup: (event: PointerEvent) => drop(event, true),
                            onPointercancel: (event: PointerEvent) => drop(event, false),
                            onKeydown: shift
                        },
                        For({
                            get each() { return chosen(); },
                            key: (one) => one.key,
                            children: (one) => h('li',
                                {
                                    tabindex: '0',
                                    'aria-describedby': 'file-sheet-order',
                                    class: () =>
                                    {
                                        const oneNow = one();
                                        return [
                                    'relative aspect-square overflow-hidden rounded-tile border bg-field outline-offset-2',
                                    faultOf(oneNow, asFile()) === null ? 'border-line' : 'border-danger ring-2 ring-danger/40',
                                    oneNow.key === lifted() ? 'z-10 cursor-grabbing opacity-90 shadow-xl shadow-black/40' : 'cursor-grab',
                                    oneNow.key === aimed() ? 'ring-2 ring-accent' : ''
                                ].filter(Boolean).join(' ');
                                    },
                                    style: () =>
                                    {
                                        const carriedNow = carried();
                                        return one().key === lifted()
                                            ? `transform: translate(${ carriedNow.x }px, ${ carriedNow.y }px) scale(1.05)`
                                            : '';
                                    },
                                    'aria-label': () => one().file.name,
                                    'data-item': () => one().key,
                                    'data-lifted': () => one().key === lifted() ? '' : undefined,
                                    'data-aimed': () => one().key === aimed() ? '' : undefined,
                                    'data-fault': () => faultOf(one(), asFile()) ?? undefined
                                },
                                Show({
                                    get when() { return !one().preparing; },
                                    fallback: () => h('span',
                                        { class: 'absolute inset-0 flex items-center justify-center', role: 'status' },
                                        Spinner({ get size() { return 18; } }),
                                        h('span', { class: 'sr-only' }, () => locale.t('chat.attach.preparing'))
                                    ),
                                    children: () => Show({
                                        get when()
                                        {
                                            const oneNow = one();
                                            return oneNow.preview !== '' || thumbOf(oneNow.draft?.thumb) !== null;
                                        },
                                        fallback: () => h('span',
                                            {
                                                class: 'absolute inset-0 flex flex-col items-center justify-center gap-1 p-1.5 text-center'
                                            },
                                            Icon({
                                                get name() { return one().draft?.as === 'video' ? 'film' : 'file'; },
                                                get size() { return 20; },
                                                class: 'text-muted'
                                            }),
                                            h('span',
                                                {
                                                    class: 'line-clamp-2 max-w-full break-all text-ui-2xs text-muted',
                                                    dir: 'auto'
                                                },
                                                () => one().file.name
                                            )
                                        ),
                                        children: () => h('img',
                                            {
                                                class: 'absolute inset-0 h-full w-full object-cover',
                                                draggable: 'false',
                                                src: () =>
                                                {
                                                    const oneNow = one();
                                                    return oneNow.preview !== ''
                                                        ? oneNow.preview
                                                        : thumbOf(oneNow.draft?.thumb) ?? '';
                                                },
                                                alt: () => one().file.name
                                            }
                                        )
                                    })
                                }),
                                Show({
                                    get when() { return one().draft?.as === 'video'; },
                                    children: () => h('span',
                                        {
                                            class: 'pointer-events-none absolute start-1 top-1 flex rounded-full bg-black/55 p-1 text-white',
                                            'aria-hidden': 'true'
                                        },
                                        Icon({ name: 'film', get size() { return 12; } })
                                    )
                                }),
                                Show({
                                    get when() { return faultOf(one(), asFile()) !== null; },
                                    children: () => h('span',
                                        {
                                            class: 'pointer-events-none absolute inset-x-0 bottom-0 flex items-center gap-1 bg-danger/85 px-1.5 py-0.5 text-ui-2xs font-semibold text-white'
                                        },
                                        Icon({ name: 'alert', get size() { return 12; } }),
                                        h('span', { class: 'truncate' },
                                            () =>
                                            {
                                                const oneNow = one();
                                                const asFileNow = asFile();
                                                return faultOf(oneNow, asFileNow) === 'unreadable'
                                                    ? locale.t('chat.attach.unreadable')
                                                    : faultOf(oneNow, asFileNow) === 'refused'
                                                        ? locale.t('chat.attach.refusedShort')
                                                        : sizeSaid(
                                                            oneNow.draft?.plain.byteLength ?? oneNow.file.size,
                                                            locale
                                                        );
                                            }
                                        )
                                    )
                                }),
                                h('span', { class: 'absolute end-0.5 top-0.5', 'data-remove': true },
                                    IconButton({
                                        icon: 'close',
                                        get label()
                                        {
                                            return locale.t('chat.attach.remove', { name: one().file.name });
                                        },
                                        variant: 'ghost',
                                        size: 'sm',
                                        class: 'rounded-full! bg-black/55! text-white! hover:bg-black/70!',
                                        onClick: () => remove(one().key)
                                    })
                                )
                            )
                        })
                    ),
                    h('span', { class: 'sr-only', id: 'file-sheet-order' }, () => locale.t('chat.attach.order')),
                    h('span', { class: 'sr-only', 'aria-live': 'polite', 'data-moved': true }, () => movedSaid()),
                    Show({
                        get when() { return stuck(); },
                        children: () => h('p', { class: 'text-ui-sm text-danger', role: 'alert', 'data-over': true },
                            () => stuckSaid()
                        )
                    }),
                    Show({
                        get when() { return left(); },
                        children: () => h('p', { class: 'text-ui-sm text-muted', role: 'status', 'data-left': true },
                            () => locale.t('chat.attach.first', { count: FILE_ALBUM_MOST })
                        )
                    })
                ),
                children: () => [
                    h('div',
                        {
                            class: 'flex min-h-24 items-center justify-center overflow-hidden rounded-tile border border-line bg-field'
                        },
                        Show({
                            get when() { return !preparing(); },
                            fallback: () => h('span', { class: 'flex items-center gap-2 p-6 text-ui-sm text-muted', role: 'status' },
                                Spinner({ get size() { return 18; } }),
                                () => locale.t('chat.attach.preparing')
                            ),
                            children: () => Show({
                                get when() { return preview() !== ''; },
                                fallback: () => h('span', { class: 'flex w-full min-w-0 items-center gap-3 p-4' },
                                    h('span',
                                        {
                                            class: 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-fill text-accent-ink'
                                        },
                                        Icon({
                                            get name() { return firstDraft()?.as === 'video' ? 'film' : 'file'; },
                                            get size() { return 20; }
                                        })
                                    ),
                                    h('span', { class: 'flex min-w-0 flex-col' },
                                        h('span', { class: 'truncate text-ui-sm font-semibold text-text', dir: 'auto' },
                                            () => firstDraft()?.name ?? first()?.file.name ?? ''
                                        ),
                                        h('span', { class: 'text-ui-xs tabular-nums text-muted', 'data-size': true },
                                            () => size()
                                        )
                                    )
                                ),
                                children: () => h('span', { class: 'relative flex w-full justify-center bg-black/30' },
                                    h('img',
                                        {
                                            class: 'max-h-72 max-w-full object-contain',
                                            src: () => preview(),
                                            alt: () => firstDraft()?.name ?? ''
                                        }
                                    ),
                                    h('span',
                                        {
                                            class: 'absolute start-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-ui-2xs font-medium tabular-nums text-white',
                                            'data-size': true
                                        },
                                        () => size()
                                    )
                                )
                            })
                        })
                    ),
                    Show({
                        get when() { return over() && !preparing(); },
                        children: () => h('p', { class: 'text-ui-sm text-danger', role: 'alert', 'data-over': true },
                            () => locale.t('chat.attach.tooLarge', { size: size(), most: most() })
                        )
                    }),
                    Show({
                        get when() { return unreadable(); },
                        children: () => h('p', { class: 'text-ui-sm text-danger', role: 'alert' },
                            () => locale.t('chat.attach.unreadable')
                        )
                    }),
                    Show({
                        get when() { return refusalSaid() !== ''; },
                        children: () => h('p', { class: 'text-ui-sm text-danger', role: 'alert', 'data-refused': true },
                            () => refusalSaid()
                        )
                    })
                ]
            }),
            Show({
                get when() { return choosable(); },
                children: () => Toggle({
                    get checked() { return asFile(); },
                    get label() { return locale.t(single() ? 'chat.attach.asFile' : 'chat.attach.asFiles'); },
                    get description() { return hint(); },
                    get disabled() { return preparing(); },
                    get onChange() { return toggle; }
                })
            }),
            TextArea({
                get value() { return caption(); },
                onInput: (value) => setCaption.set(value),
                get placeholder() { return locale.t('chat.attach.caption'); },
                get label() { return locale.t('chat.attach.caption'); },
                get maxlength() { return FILE_CAPTION_MOST; },
                enterkeyhint: 'send',
                get onEnter() { return send; }
            }),
            Button({
                variant: 'primary',
                block: true,
                leading: 'send',
                get disabled() { return !ready(); },
                get loading() { return sending(); },
                get onClick() { return send; },
                children: () => locale.t('chat.attach.send')
            })
        );
    });
}
