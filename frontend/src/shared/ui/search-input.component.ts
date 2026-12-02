import { h, componentScope } from 'azerothjs';

import Input from './input.component.ts';

export default function SearchInput(props: {
    value: string;
    onInput: (value: string) => void;
    placeholder: string;
    label: string;
    autofocus?: boolean;
    class?: string;
    onEnter?: () => void;
})
{
    return componentScope(() =>
    {
        return h('div', { role: 'search', class: () => props.class },
            Input({
                get value() { return props.value; },
                get onInput() { return props.onInput; },
                type: 'search',
                leading: 'search',
                clearable: true,
                get placeholder() { return props.placeholder; },
                get label() { return props.label; },
                get autofocus() { return props.autofocus; },
                enterkeyhint: 'search',
                autocomplete: 'off',
                get onEnter() { return props.onEnter; }
            })
        );
    });
}
