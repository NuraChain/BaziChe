import { createSignal, createMemo, onMount, createEffect, h, Show, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import { useDevice } from '../../../shared/stores/device.store.ts';
import { useEmojiPop } from '../stores/emoji-pop.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { useVoiceRooms } from '../../calls/stores/voice-rooms.store.ts';
import IconButton from '../../../shared/ui/icon-button.ts';
import TextArea from '../../../shared/ui/text-area.ts';
import type { ChatAction, MenuPoint } from './actions.ts';
import ContextMenu from './context-menu.component.ts';
import LazyEmojiPicker from './lazy-emoji-picker.component.ts';
import LazyVoiceRecorder from './lazy-voice-recorder.component.ts';

type RecorderModule = typeof import('../../calls/stores/voice-recorder.store.ts');

/**
 * The recorder, fetched once a composer that can record is on screen and kept, so a press on the
 * microphone reaches it in the same moment.
 *
 * Fetching it at the press put a network round trip between the press and `getUserMedia`. Chrome
 * forgives that; Safari does not: past the press, the AudioContext the recorder opens stays
 * suspended and the microphone may never be granted, so on Safari the button did nothing. The
 * press now starts the recording itself, and only a press before the chunk has come waits for it.
 */
let recorderModule: RecorderModule | null = null;

let recorderComing: Promise<RecorderModule> | null = null;

const fetchRecorder = () =>
{
    recorderComing ??= import('../../calls/stores/voice-recorder.store.ts').then((module) =>
    {
        recorderModule = module;
        return module;
    }, (error: unknown) =>
    {
        recorderComing = null;
        throw error;
    });

    return recorderComing;
};

export default function Composer(props: {
    value: string;
    disabled?: boolean;
    reply?: { name: string; text: string } | null;

    /** What the line being edited says now, while the field holds its new words. */
    editing?: string | null;
    placeholder?: string;
    maxlength?: number;
    compact?: boolean;

    /** Floats over the thread as the island does: no strip behind it, and only the bar takes a press. */
    floating?: boolean;
    onCancelReply?: () => void;
    onCancelEdit?: () => void;

    /** Up in an empty field: the reader's last line is edited, as a desktop messenger does it. */
    onUp?: () => void;
    onInput: (value: string) => void;
    onSend: () => void;
    onGame?: () => void;

    /**
     * The room a voice message is recorded into and a photo, a video or a file is sent into, handed
     * only where they can be sent.
     */
    record?: string;

    /**
     * Why a photo, a video, a file or a voice message cannot be sent here after all, said when the
     * reader reaches for one: the microphone and the paper clip stay where they are, as a group that
     * keeps them to its staff leaves them.
     */
    media?: string;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const device = useDevice();
        const pop = useEmojiPop();
        const rooms = useVoiceRooms();
        const overlay = useOverlay();
        const toasts = useToasts();

        let picker: HTMLInputElement | null = null;

        let media: HTMLInputElement | null = null;

        let camera: HTMLInputElement | null = null;

        let clip: HTMLElement | null = null;

        /** Where the paperclip's menu stands while it is open: beside the paperclip, above it when the room below is short. */
        const [offered, setOffered] = createSignal(null as MenuPoint | null);
        const [dropping, setDropping] = createSignal(false);
        const [docked, setDocked] = createSignal(false);
        let bar: HTMLElement | null = null;
        const editing = createMemo(() => props.editing !== undefined && props.editing !== null && props.disabled !== true);
        const attaching = createMemo(() => props.record !== undefined && props.disabled !== true && !editing());
        /** What the paperclip offers (MS-D48): photos and videos from the gallery, the camera where a finger holds the device, and any file. */
        const choices = createMemo(() => [
            { id: 'media', icon: 'image', label: locale.t('chat.attach.media'), run: () => media?.click() } satisfies ChatAction,
            ...(device.coarse() ? [ { id: 'camera', icon: 'camera', label: locale.t('chat.attach.camera'), run: () => camera?.click() } satisfies ChatAction ] : []),
            { id: 'file', icon: 'file', label: locale.t('chat.attach.file'), run: () => picker?.click() } satisfies ChatAction
        ]);
        const replying = createMemo(() => !editing() && props.reply !== undefined && props.reply !== null && props.disabled !== true);
        const empty = createMemo(() => props.value.trim() === '');
        /** The microphone stands where Send is while there is nothing to send, as a messenger has it. */
        const speaking = createMemo(() => props.record !== undefined && props.disabled !== true && !editing() && empty());
        const recording = createMemo(() => props.record !== undefined && rooms.has(props.record));
        const writing = createMemo(() => !recording());
        let recorded = false;

        const field = (): HTMLTextAreaElement | null => bar?.querySelector('textarea') ?? null;

        const insert = (emoji: string) =>
        {
            const area = field();
            const value = props.value;
            const start = area?.selectionStart ?? value.length;
            const end = area?.selectionEnd ?? value.length;

            props.onInput(`${ value.slice(0, start) }${ emoji }${ value.slice(end) }`);

            requestAnimationFrame(() =>
            {
                const target = field();
                if (target !== null)
                {
                    const caret = start + emoji.length;
                    target.focus({ preventScroll: true });
                    target.setSelectionRange(caret, caret);
                }
            });
        };

        const emoji = () =>
        {
            if (device.coarse() || device.posture() === 'phone')
            {
                setDocked.set(!docked());
                return;
            }

            if (bar !== null)
            {
                pop.toggle({ anchor: bar, pick: insert, side: 'top', align: 'end', keep: true });
            }
        };

        const send = () =>
        {
            setDocked.set(false);
            pop.close();
            props.onSend();
        };

        /** Says why nothing but words can be sent here, and answers whether it did. */
        const refused = () =>
        {
            if (props.media === undefined)
            {
                return false;
            }
            toasts.show({ kind: 'warning', text: props.media, dedupe: 'composer-media' });
            return true;
        };

        const record = () =>
        {
            const room = props.record;

            if (room === undefined || refused())
            {
                return;
            }

            setDocked.set(false);
            pop.close();
            rooms.set(room, true);

            // Within the press when it can be: Safari grants the microphone and starts audio only there.
            const started = recorderModule === null
                ? fetchRecorder().then((module) => module.useVoiceRecorder().start(room))
                : recorderModule.useVoiceRecorder().start(room);

            void started.catch(() => rooms.set(room, false));
        };
        onMount(() => {
            if (props.record !== undefined)
            {
                void fetchRecorder().catch(() => undefined);
            }
        });
        /**
         * Files picked, pasted or dropped together open the sheet that shows what is about to go, with the
         * words in the field as its caption. The sheet is a chunk of its own, fetched at the first file.
         */
        const attach = (files: readonly File[]) =>
        {
            const room = props.record;

            if (files.length === 0 || room === undefined || !attaching() || refused())
            {
                return;
            }

            setDocked.set(false);
            pop.close();
            void import('./file-sheet.component.ts')
                .then((module) => overlay.open(module.default, {
                    room,
                    files,
                    caption: props.value,
                    onSent: () => props.onInput('')
                }, { label: locale.t('chat.attach'), id: 'file-sheet' }))
                .catch(() => toasts.show({ kind: 'warning', text: locale.t('chat.attach.unreadable'), dedupe: 'file-sheet' }));
        };

        /** The paperclip's menu, beside the paperclip: what it offers is chosen there, and a choice opens its picker in the same press. */
        const offer = () =>
        {
            if (refused() || clip === null)
            {
                return;
            }

            const box = clip.getBoundingClientRect();

            setOffered.set({ x: box.left, y: box.top, width: box.width, height: box.height });
        };

        const picked = (event: Event) =>
        {
            const input = event.currentTarget as HTMLInputElement;

            attach(Array.from(input.files ?? []));
            input.value = '';
        };

        const pasted = (event: ClipboardEvent) =>
        {
            const files = Array.from(event.clipboardData?.files ?? []);

            if (files.length > 0 && attaching())
            {
                event.preventDefault();
                attach(files);
            }
        };

        const carrying = (event: DragEvent) => attaching() && [...(event.dataTransfer?.types ?? [])].includes('Files');

        const over = (event: DragEvent) =>
        {
            if (carrying(event))
            {
                event.preventDefault();
                setDropping.set(props.media === undefined);
            }
        };

        const dropped = (event: DragEvent) =>
        {
            setDropping.set(false);

            if (carrying(event))
            {
                event.preventDefault();
                attach(Array.from(event.dataTransfer?.files ?? []));
            }
        };

        /** A recording sent or deleted gives the keyboard back to the field it took it from. */
        createEffect(() => {
            const now = recording();

            if (recorded && !now && bar !== null && (document.activeElement === document.body || bar.contains(document.activeElement)))
            {
                requestAnimationFrame(() => field()?.focus({ preventScroll: true }));
            }

            recorded = now;
        });
        const keys = (event: KeyboardEvent) =>
        {
            if (event.key === 'ArrowUp' && !editing() && props.onUp !== undefined && props.value === '' && event.target instanceof HTMLTextAreaElement
                && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey)
            {
                event.preventDefault();
                props.onUp();
                return;
            }

            if (event.key !== 'Escape')
            {
                return;
            }

            if (docked())
            {
                setDocked.set(false);
                event.stopPropagation();
                return;
            }

            if (editing())
            {
                props.onCancelEdit?.();
                event.stopPropagation();
                return;
            }

            if (replying())
            {
                props.onCancelReply?.();
                event.stopPropagation();
            }
        };

        return h('div',
            {
                class: () => props.compact === true
                    ? ''
                    : props.floating === true ? 'safe-b' : 'safe-b border-t border-line bg-void/95 backdrop-blur-md',
                onKeydown: keys,
                onPaste: pasted,
                onDragover: over,
                onDragleave: () => setDropping.set(false),
                onDrop: dropped
            },
            h('div',
                {
                    class: () => props.compact === true
                        ? 'flex flex-col gap-2'
                        : 'flex w-full flex-col gap-2 px-3 py-2.5 sm:px-5'
                },
                Show({
                    get when() { return docked() && props.disabled !== true; },
                    children: () => h('div', { class: 'pointer-events-auto' },
                        LazyEmojiPicker({ get onPick() { return insert; } })
                    )
                }),
                h('div',
                    {
                        ref: (element: HTMLDivElement) => bar = element,
                        class: () => [
                    'flex flex-col overflow-hidden rounded-[1.375rem] border transition-[border-color,box-shadow] duration-150 motion-reduce:transition-none',
                    props.floating === true ? 'pointer-events-auto bg-void/35 shadow-[var(--shadow-2)] backdrop-blur-xl backdrop-saturate-150' : 'bg-field',
                    props.disabled === true ? 'border-line opacity-60' : 'border-line-strong focus-within:border-accent/70 focus-within:ring-3 focus-within:ring-accent/15',
                    dropping() ? 'border-accent! ring-3 ring-accent/30' : ''
                ].filter(Boolean).join(' '),
                        'data-dropping': () => dropping() ? '' : undefined
                    },
                    Show({
                        get when() { return editing(); },
                        children: () => h('div',
                            {
                                class: 'flex items-center gap-2.5 border-b border-line bg-raised/40 py-1.5 ps-3 pe-1.5',
                                'data-editing': true
                            },
                            Icon({ name: 'edit', get size() { return 16; }, class: 'shrink-0 text-accent' }),
                            h('span', { class: 'flex min-w-0 flex-1 flex-col border-s-2 border-accent ps-2.5' },
                                h('span', { class: 'truncate text-ui-xs font-semibold text-accent' },
                                    () => locale.t('chat.editing')
                                ),
                                h('span', { class: 'truncate text-ui-xs text-muted', dir: 'auto' },
                                    () => props.editing ?? ''
                                )
                            ),
                            IconButton({
                                icon: 'close',
                                get label() { return locale.t('chat.editCancel'); },
                                variant: 'ghost',
                                size: 'sm',
                                class: 'rounded-full!',
                                onClick: () => props.onCancelEdit?.()
                            })
                        )
                    }),
                    Show({
                        get when() { return replying(); },
                        children: () => h('div',
                            { class: 'flex items-center gap-2.5 border-b border-line bg-raised/40 py-1.5 ps-3 pe-1.5' },
                            Icon({ name: 'reply', get size() { return 16; }, class: 'icon-flip shrink-0 text-accent' }),
                            h('span', { class: 'flex min-w-0 flex-1 flex-col border-s-2 border-accent ps-2.5' },
                                h('span', { class: 'truncate text-ui-xs font-semibold text-accent', dir: 'auto' },
                                    () => locale.t('chat.replyingTo', { name: props.reply?.name ?? '' })
                                ),
                                h('span', { class: 'truncate text-ui-xs text-muted', dir: 'auto' },
                                    () => props.reply?.text ?? ''
                                )
                            ),
                            IconButton({
                                icon: 'close',
                                get label() { return locale.t('chat.replyCancel'); },
                                variant: 'ghost',
                                size: 'sm',
                                class: 'rounded-full!',
                                onClick: () => props.onCancelReply?.()
                            })
                        )
                    }),
                    Show({
                        get when() { return recording(); },
                        children: () => LazyVoiceRecorder({ get room() { return props.record ?? ''; } })
                    }),
                    Show({
                        get when() { return writing(); },
                        children: () => h('form',
                            {
                                class: 'flex items-end gap-0.5 p-1',
                                onSubmit: (event: SubmitEvent) =>
                                {
                                    event.preventDefault();
                                    send();
                                }
                            },
                            Show({
                                get when() { return props.onGame !== undefined; },
                                children: () => IconButton({
                                    icon: 'add',
                                    get label() { return locale.t('chat.gameMenu'); },
                                    variant: 'ghost',
                                    class: 'rounded-full! text-muted hover:text-text',
                                    get disabled() { return props.disabled === true; },
                                    onClick: () => props.onGame?.()
                                })
                            }),
                            Show({
                                get when() { return attaching(); },
                                children: () => [
                                    // The paperclip steps aside once a word is typed, as the microphone does, to give the words the room.
                                    Show({
                                        get when() { return empty(); },
                                        children: () => h('span',
                                            { class: 'flex shrink-0', ref: (element: HTMLSpanElement) => clip = element },
                                            IconButton({
                                                icon: 'attach',
                                                get label() { return locale.t('chat.attach'); },
                                                variant: 'ghost',
                                                class: 'rounded-full! text-muted hover:text-text',
                                                get expanded() { return offered() !== null; },
                                                get onClick() { return offer; }
                                            })
                                        )
                                    }),
                                    h('input',
                                        {
                                            type: 'file',
                                            accept: 'image/*,video/*',
                                            multiple: true,
                                            class: 'hidden',
                                            tabindex: '-1',
                                            'aria-hidden': 'true',
                                            'data-attach': 'media',
                                            ref: (element: HTMLInputElement) => media = element,
                                            onChange: picked
                                        }
                                    ),
                                    h('input',
                                        {
                                            type: 'file',
                                            accept: 'image/*,video/*',
                                            capture: 'environment',
                                            class: 'hidden',
                                            tabindex: '-1',
                                            'aria-hidden': 'true',
                                            'data-attach': 'camera',
                                            ref: (element: HTMLInputElement) => camera = element,
                                            onChange: picked
                                        }
                                    ),
                                    h('input',
                                        {
                                            type: 'file',
                                            multiple: true,
                                            class: 'hidden',
                                            tabindex: '-1',
                                            'aria-hidden': 'true',
                                            'data-attach': 'file',
                                            ref: (element: HTMLInputElement) => picker = element,
                                            onChange: picked
                                        }
                                    ),
                                    Show({
                                        get when() { return offered(); },
                                        children: (at) => ContextMenu({
                                            get at() { return at(); },
                                            get label() { return locale.t('chat.attach'); },
                                            get items() { return choices(); },
                                            onClose: () => setOffered.set(null)
                                        })
                                    })
                                ]
                            }),
                            TextArea({
                                get value() { return props.value; },
                                get onInput() { return props.onInput; },
                                get placeholder() { return props.placeholder ?? locale.t('chat.composer'); },
                                get label() { return props.placeholder ?? locale.t('chat.composer'); },
                                get disabled() { return props.disabled === true; },
                                get enterkeyhint() { return editing() ? 'done' : 'send'; },
                                get maxlength() { return props.maxlength ?? 500; },
                                get class()
                                {
                                    return [
                                        'min-w-0 flex-1 border-0! bg-transparent! py-0! opacity-100!',
                                        props.onGame === undefined && !attaching() ? 'ps-3!' : 'ps-1!',
                                        'pe-1!'
                                    ].join(' ');
                                },
                                get onEnter() { return send; }
                            }),
                            IconButton({
                                icon: 'smile',
                                get label() { return locale.t('emoji.title'); },
                                variant: 'ghost',
                                get pressed() { return docked() || pop.current()?.anchor === bar; },
                                get disabled() { return props.disabled === true; },
                                class: 'rounded-full! text-muted hover:text-text',
                                get onClick() { return emoji; }
                            }),
                            Show({
                                get when() { return speaking(); },
                                fallback: () => IconButton({
                                    get icon() { return editing() ? 'selected' : 'send'; },
                                    get label() { return locale.t(editing() ? 'chat.editSave' : 'chat.send'); },
                                    get variant() { return empty() ? 'ghost' : 'primary'; },
                                    get flip() { return !editing(); },
                                    get class() { return empty() ? 'rounded-full! text-faint' : 'rounded-full!'; },
                                    get disabled() { return props.disabled === true || empty(); },
                                    get onClick() { return send; }
                                }),
                                children: () => IconButton({
                                    icon: 'voice',
                                    get label() { return locale.t('chat.voice.record'); },
                                    variant: 'ghost',
                                    class: 'rounded-full! text-muted hover:text-text',
                                    get onClick() { return record; }
                                })
                            })
                        )
                    })
                )
            )
        );
    });
}
