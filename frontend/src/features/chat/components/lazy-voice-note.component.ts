import { Dynamic, type MountNode, createSignal, createMemo, onMount, Show, h, componentScope } from 'azerothjs';

import type { Message } from '../data/chat.ts';
import { asDynamic } from '../../../shared/lib/dynamic.ts';

interface NoteProps
{
    message: Message;
    mine: boolean;
    reserve: string;
    trail: boolean;
}

type Note = (props: NoteProps) => MountNode;

/** Kept once it has come, so every voice message after the first is drawn whole at once. */
let arrived: Note | null = null;

/**
 * The player of a voice message, a chunk of its own, fetched by the first voice message a thread
 * draws: a thread of words carries none of it. Until it comes the bubble keeps the player's size.
 */
export default function LazyVoiceNote(props: NoteProps)
{
    return componentScope(() =>
    {
        const [Note, setNote] = createSignal(arrived);
        const ready = createMemo(() => Note() !== null);
        const reserve = createMemo(() => props.reserve);
        const room = createMemo(() => props.trail ? 'invisible ms-auto ps-2 pe-4' : 'invisible ms-auto ps-2');
        onMount(() => {
            if (Note() === null)
            {
                void import('./voice-note.component.ts').then(
                    (module) =>
                    {
                        arrived = module.default as Note;
                        setNote.set(arrived);
                    },
                    () => undefined
                );
            }
        });

        return Show({
            get when() { return ready(); },
            fallback: () => h('div', { class: 'flex items-center gap-2.5 py-0.5', dir: 'ltr', 'aria-hidden': 'true' },
                h('span',
                    {
                        class: () => props.mine
                            ? 'h-10 w-10 shrink-0 rounded-full bg-accent-ink/80 coarse:h-11 coarse:w-11'
                            : 'h-10 w-10 shrink-0 rounded-full bg-accent-fill/80 coarse:h-11 coarse:w-11'
                    }
                ),
                h('span', { class: 'flex w-48 min-w-0 max-w-full flex-col gap-1' },
                    h('span', { class: 'h-6 w-full' }),
                    h('span', { class: 'flex min-h-3 text-ui-2xs leading-none' },
                        h('span', { class: () => room() }, () => reserve())
                    )
                )
            ),
            children: () => Dynamic({
                component: () => asDynamic(Note()!),
                props: () => ({ message: props.message, mine: props.mine, reserve: props.reserve, trail: props.trail })
            })
        });
    });
}
