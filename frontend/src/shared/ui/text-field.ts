import { componentScope } from 'azerothjs';

import Icon from '../icons/icon.component.ts';
import type { IconName } from '../icons/registry.ts';
import Alert from './alert.ts';
import { div, input, label, p } from './tags.ts';

/**
 * A line of text to type, in daisyUI's large field: its label with a short hint beside it, an icon
 * inside the box, and what is wrong with it underneath, read out as it appears.
 *
 * daisyUI draws the box round a `<label>` holding the input, so a press anywhere in it, the icon
 * included, puts the caret in the field. `error` turns the box red and says why; empty, it says nothing.
 */
export default function TextField(props: {
    id: string;
    label: string;
    hint?: string;
    icon?: IconName;
    error?: string;
    value: string;
    onInput: (value: string) => void;
    name?: string;
    placeholder?: string;
    maxlength?: number;
    autocomplete?: string;
    enterkeyhint?: string;
    ref?: (element: HTMLInputElement) => void;
})
{
    return componentScope(() =>
    {
        const hintId = `${ props.id }-hint`;
        const errorId = `${ props.id }-error`;
        const wrong = () => (props.error ?? '') !== '';
        const described = () => [wrong() && errorId, props.hint !== undefined && hintId].filter(Boolean).join(' ') || undefined;

        return div('flex w-full flex-col gap-1.5',
            div('flex flex-wrap items-baseline gap-x-2',
                label({ class: 'text-ui-base font-semibold', for: props.id }, () => props.label),
                props.hint === undefined ? null : p({ id: hintId, class: 'm-0 text-ui-xs text-base-content/60' }, () => props.hint ?? '')),
            label(['daisy-input daisy-input-lg w-full', () => wrong() && 'daisy-input-error'],
                props.icon === undefined ? null : Icon({ name: props.icon, size: 20, class: 'shrink-0 opacity-60' }),
                input({
                    id: props.id,
                    class: 'grow text-ui-input',
                    ref: props.ref,
                    type: 'text',
                    name: props.name,
                    autocomplete: props.autocomplete,
                    spellcheck: 'false',
                    enterkeyhint: props.enterkeyhint,
                    maxlength: props.maxlength,
                    required: true,
                    placeholder: () => props.placeholder ?? '',
                    value: () => props.value,
                    'aria-invalid': () => wrong() ? 'true' : undefined,
                    'aria-describedby': described,
                    onInput: (event: Event) => props.onInput((event.currentTarget as HTMLInputElement).value)
                })),
            Alert({ id: errorId, look: 'line', get show() { return wrong(); }, get text() { return props.error ?? ''; } }));
    });
}
