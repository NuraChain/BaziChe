import { createMemo, createSignal, h, Show, componentScope } from 'azerothjs';

import Input from './input.ts';

/**
 * A search that waits as an icon beside a heading and opens into a field when pressed: for a page whose
 * list is searched now and then, where a field always open would push the list down.
 *
 * It is the field itself, narrowed to its icon, so opening it is the field growing, not one control
 * swapped for another. It stays open while it holds words, and closes when it is left empty or Escape
 * clears it.
 */
export default function SearchToggle(props: {
    value: string;
    onInput: (value: string) => void;
    placeholder: string;
    label: string;
    class?: string;
})
{
    return componentScope(() =>
    {
        let frame: HTMLDivElement | null = null;
        const [asked, setAsked] = createSignal(false);
        const open = createMemo(() => asked() || props.value !== '');
        const field = () => frame?.querySelector('input') ?? null;

        const start = () =>
        {
            setAsked.set(true);
            // The field grows as it takes the caret, so the keyboard comes up with the first press.
            field()?.focus();
        };

        return h('div',
            {
                role: 'search',
                ref: (element: HTMLDivElement) => frame = element,
                class: () => [
                    'relative max-w-full shrink-0 transition-[width] duration-200 ease-ui',
                    open() ? 'w-60' : 'w-12',
                    props.class ?? ''
                ].filter(Boolean).join(' '),
                onKeydown: (event: KeyboardEvent) =>
                {
                    if (event.key !== 'Escape' || !open())
                    {
                        return;
                    }

                    event.preventDefault();
                    props.onInput('');
                    setAsked.set(false);
                    field()?.blur();
                }
            },
            Input({
                get value() { return props.value; },
                get onInput() { return props.onInput; },
                type: 'search',
                leading: 'search',
                get clearable() { return open(); },
                get placeholder() { return props.placeholder; },
                get label() { return props.label; },
                enterkeyhint: 'search',
                autocomplete: 'off',
                class: 'overflow-hidden',
                // Reached by Tab or a shortcut rather than a press, it opens all the same.
                onFocus: () => setAsked.set(true),
                onBlur: () =>
                {
                    if (props.value === '')
                    {
                        setAsked.set(false);
                    }
                }
            }),
            Show({
                get when() { return !open(); },
                children: () => h('button',
                    {
                        type: 'button',
                        class: 'absolute inset-0 cursor-pointer rounded-control',
                        'aria-label': () => props.label,
                        onClick: start
                    }
                )
            })
        );
    });
}
