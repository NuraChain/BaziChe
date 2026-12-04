import { componentScope, createMemo, untrack } from 'azerothjs';

import Alert from './alert.ts';
import { button, div, fieldset, input, label, legend, span } from './tags.ts';
import { FIELD_BOX, FIELD_EDGE, FIELD_INPUT } from './variants.ts';

/**
 * A recovery phrase to type: one numbered box a word, four to a row where the field is wide enough
 * (28rem) and two on a phone, so the longest word on the list always fits, in the screens' field.
 *
 * People copy a phrase from paper one word at a time, or paste the whole of it from a password
 * manager, so both work: a space moves to the next box, and a paste of several words fills the boxes
 * from the one it landed in. The words are Latin whatever the page's language, so each box is
 * left to right, and nothing the browser does to typed text (capitals, spelling, suggestions) is let near them.
 *
 * `other` puts a link beside the legend that switches to the phrase's other length (12 or 24 words):
 * the boxes are laid out again for as many words as `words` then holds.
 */
export default function PhraseField(props: {
    id: string;
    legend: string;
    wordLabel: (number: number) => string;
    words: readonly string[];
    onChange: (words: string[]) => void;
    error?: string;
    onEnter?: () => void;
    other?: { label: string; onSwitch: () => void };
})
{
    return componentScope(() =>
    {
        let boxes: HTMLInputElement[] = [];
        const count = createMemo(() => props.words.length);
        const errorId = `${ props.id }-error`;
        const wrong = () => (props.error ?? '') !== '';
        const focusAt = (at: number) => boxes[Math.min(at, props.words.length - 1)]?.focus();

        /** What was typed into box `at`: one word stays there, several are laid out from it onwards. */
        const typed = (at: number, value: string) =>
        {
            const next = [...props.words];
            const parts = value.split(/\s+/u);
            const words = parts.filter((part) => part !== '');

            if (parts.length === 1)
            {
                next[at] = value;
                props.onChange(next);
                return;
            }

            words.forEach((word, step) =>
            {
                if (at + step < next.length)
                {
                    next[at + step] = word;
                }
            });
            props.onChange(next);
            // The box keeps only its own word, whatever spaces came with it.
            boxes[at].value = next[at];
            // A space after a word goes on to the next box; a pasted phrase leaves the caret after its last word.
            focusAt(at + Math.max(words.length - (/\s$/u.test(value) ? 0 : 1), 0));
        };

        return fieldset('@container m-0 flex w-full min-w-0 flex-col gap-1.5 border-0 p-0',
            legend('sr-only', () => props.legend),
            div('mb-3 flex items-baseline justify-between gap-3',
                span({ class: 'text-ui-base font-semibold', 'aria-hidden': 'true' }, () => props.legend),
                props.other === undefined ? null : button({
                    type: 'button',
                    class: 'cursor-pointer text-ui-sm font-semibold text-accent transition-colors duration-150 hover:text-text',
                    onClick: () => props.other?.onSwitch()
                }, () => props.other?.label ?? '')),
            div({ class: 'grid grid-cols-2 gap-x-2 gap-y-3 @md:grid-cols-4', dir: 'ltr' },
                // Laid out again only when the number of words changes, never as one is typed, so the box being typed in keeps the caret.
                () =>
                {
                    const many = count();

                    return untrack(() =>
                    {
                        boxes = [];

                        return Array.from({ length: many }, (_, at) => box(at));
                    });
                }),
            Alert({ id: errorId, look: 'line', get show() { return wrong(); }, get text() { return props.error ?? ''; } }));

        /** Box `at`: its number and the word typed in it. */
        function box(at: number)
        {
            return label([FIELD_BOX, 'relative h-10 px-2.5 coarse:h-11', () => FIELD_EDGE[wrong() ? 'wrong' : 'right']],
                // The word's number sits in a notch on the top edge, so the word has the box's whole width: `mushroom`, the widest on the list, needs 80px.
                span({ class: 'absolute -top-2 start-1.5 bg-field px-1 text-ui-2xs leading-4 tabular-nums text-faint', 'aria-hidden': 'true' }, String(at + 1)),
                input({
                    id: `${ props.id }-${ at + 1 }`,
                    class: FIELD_INPUT,
                    ref: (element: HTMLInputElement) => boxes[at] = element,
                    type: 'text',
                    lang: 'en',
                    dir: 'ltr',
                    autocomplete: 'off',
                    autocapitalize: 'off',
                    spellcheck: 'false',
                    enterkeyhint: at === props.words.length - 1 ? 'go' : 'next',
                    'aria-label': () => props.wordLabel(at + 1),
                    'aria-invalid': () => wrong() ? 'true' : undefined,
                    'aria-describedby': () => wrong() ? errorId : undefined,
                    value: () => props.words[at] ?? '',
                    onInput: (event: Event) => typed(at, (event.currentTarget as HTMLInputElement).value),
                    onKeydown: (event: KeyboardEvent) =>
                    {
                        if (event.key !== 'Enter')
                        {
                            return;
                        }

                        event.preventDefault();

                        if (at === props.words.length - 1)
                        {
                            props.onEnter?.();
                        }
                        else
                        {
                            focusAt(at + 1);
                        }
                    }
                }));
        }
    });
}
