import { createEffect, createMemo, h, componentScope } from 'azerothjs';

import { useLocale } from '../i18n/locale.store.ts';

/**
 * How many lines it may grow to before it scrolls instead.
 *
 * Six is a paragraph. Past that the box is eating the conversation it belongs to, which is the
 * thing somebody is writing about.
 */
const MAX_ROWS = 6;

/**
 * A single-line box that grows into the message somebody is actually writing.
 *
 * The composer was an `<input>`, so a message ran off the right-hand edge at about sixty
 * characters and the only way to read back what you had typed was to arrow through it. The limit
 * is five hundred; nothing about the control admitted that.
 *
 * Enter sends and Shift+Enter breaks the line, which is the arrangement every chat product uses
 * and the one `enterkeyhint="send"` already promised on a phone keyboard.
 *
 * The height is measured rather than guessed: `height` is cleared before `scrollHeight` is read,
 * because a box that is already tall reports the height it currently HAS, so measuring without
 * clearing first makes a textarea that only ever grows - delete a line and it keeps the room.
 */
export default function TextArea(props: {
    id?: string;
    value: string;
    onInput: (value: string) => void;
    placeholder?: string;
    disabled?: boolean;
    maxlength?: number;
    describedBy?: string;
    invalid?: boolean;
    label?: string;
    enterkeyhint?: string;
    class?: string;
    onEnter?: () => void;
    onFocus?: () => void;
    onBlur?: () => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        let field: HTMLTextAreaElement | null = null;

        const fit = () =>
        {
            if (field === null)
            {
                return;
            }

            const styles = getComputedStyle(field);
            const line = Number.parseFloat(styles.lineHeight);
            const padding = Number.parseFloat(styles.paddingTop) + Number.parseFloat(styles.paddingBottom);
            const ceiling = Number.isFinite(line) ? (line * MAX_ROWS) + padding : Number.POSITIVE_INFINITY;

            field.style.height = 'auto';
            field.style.height = `${ Math.min(field.scrollHeight, ceiling) }px`;
            field.style.overflowY = field.scrollHeight > ceiling ? 'auto' : 'hidden';
        };

        /**
         * Keeps the box showing what the caller says is in it, and re-measures when that changes.
         *
         * The write is not ceremony: the composer clears its draft after a send, and a textarea holds
         * its own content, so without this the sent message would still be sitting in the box.
         */
        createEffect(() => {
            const typed = props.value;

            if (field !== null && field.value !== typed)
            {
                field.value = typed;
            }
            fit();
        });
        const shell = createMemo(() => [
            'flex items-end gap-2 rounded-control border bg-field px-3 py-1.5 text-text',
            'transition-colors duration-150',
            props.invalid === true ? 'border-danger focus-within:ring-3 focus-within:ring-danger/20' : 'border-line focus-within:border-accent',
            props.disabled === true ? 'opacity-50' : '',
            props.class ?? ''
        ].filter(Boolean).join(' '));

        return h('div', { class: () => shell() },
            h('textarea',
                {
                    class: 'min-h-9 w-full min-w-0 flex-1 resize-none bg-transparent py-1.5 text-ui-input leading-6 text-text outline-none placeholder:text-faint coarse:min-h-11 coarse:py-2.5',
                    // Empty, it reads in the page's direction: `auto` lays an empty box, placeholder and caret
                    // included, left to right in a right-to-left page. Once something is typed, the words decide.
                    dir: () => props.value === '' ? locale.dir() : 'auto',
                    rows: '1',
                    ref: (element: HTMLTextAreaElement) =>
                    {
                        field = element;
                        fit();
                    },
                    id: () => props.id,
                    value: () => props.value,
                    placeholder: () => props.placeholder,
                    disabled: () => props.disabled === true,
                    maxlength: () => props.maxlength,
                    enterkeyhint: () => props.enterkeyhint,
                    'aria-invalid': () => props.invalid === true,
                    'aria-describedby': () => props.describedBy,
                    'aria-label': () => props.label,
                    onInput: (event: InputEvent) =>
                    {
                        props.onInput((event.target as HTMLTextAreaElement).value);
                        fit();
                    },
                    onKeydown: (event: KeyboardEvent) =>
                    {
                        if (event.key === 'Enter' && !event.shiftKey && props.onEnter !== undefined)
                        {
                            event.preventDefault();
                            props.onEnter();
                        }
                    },
                    onFocus: () => props.onFocus?.(),
                    onBlur: () => props.onBlur?.()
                }
            )
        );
    });
}
