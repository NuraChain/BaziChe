import { componentScope } from 'azerothjs';

import Alert from './alert.ts';
import { div, fieldset, input, label, legend, span } from './tags.ts';
import { FIELD_BOX, FIELD_INPUT } from './text-field.ts';

/**
 * A recovery phrase to type: one numbered box a word, two to a row so the longest word on the list fits a phone, in the screens' field.
 *
 * People copy a phrase from paper one word at a time, or paste the whole of it from a password
 * manager, so both work: a space moves to the next box, and a paste of several words fills the boxes
 * from the one it landed in. The words are Latin whatever the page's language, so each box is
 * left to right, and nothing the browser does to typed text (capitals, spelling, suggestions) is let near them.
 */
export default function PhraseField(props: {
    id: string;
    legend: string;
    wordLabel: (number: number) => string;
    words: readonly string[];
    onChange: (words: string[]) => void;
    error?: string;
    onEnter?: () => void;
})
{
    return componentScope(() =>
    {
        const boxes: HTMLInputElement[] = [];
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

        return fieldset('m-0 flex w-full min-w-0 flex-col gap-1.5 border-0 p-0',
            legend('mb-1.5 p-0 text-ui-base font-semibold', () => props.legend),
            div({ class: 'grid grid-cols-2 gap-2', dir: 'ltr' },
                props.words.map((_, at) => label([FIELD_BOX, 'h-10 gap-1.5 px-2.5 coarse:h-11', () => wrong() ? 'border-danger' : 'border-line hover:border-line-strong'],
                    span({ class: 'w-4 shrink-0 text-end text-ui-xs tabular-nums text-faint', 'aria-hidden': 'true' }, String(at + 1)),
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
                    })))),
            Alert({ id: errorId, look: 'line', get show() { return wrong(); }, get text() { return props.error ?? ''; } }));
    });
}
