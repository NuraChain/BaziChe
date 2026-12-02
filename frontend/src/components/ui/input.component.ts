import { createMemo, h, Show, componentScope } from 'azerothjs';

import Icon from '../../icons/icon.component.ts';
import type { IconName } from '../../icons/registry.ts';
import { useLocale } from '../../stores/locale.store.ts';

export default function Input(props: {
    id?: string;
    value: string;
    onInput: (value: string) => void;
    type?: string;
    placeholder?: string;
    leading?: IconName;
    clearable?: boolean;
    invalid?: boolean;
    disabled?: boolean;
    autofocus?: boolean;
    autocomplete?: string;
    inputmode?: string;
    enterkeyhint?: string;
    maxlength?: number;
    describedBy?: string;
    label?: string;
    class?: string;
    onEnter?: () => void;
    onFocus?: () => void;
    onBlur?: () => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();

        let field: HTMLInputElement | null = null;
        const shell = createMemo(() => [
            'flex h-12 items-center gap-2 rounded-control border bg-field px-3 text-text',
            'transition-colors duration-150',
            props.invalid === true ? 'border-danger focus-within:ring-3 focus-within:ring-danger/20' : 'border-line focus-within:border-accent',
            props.disabled === true ? 'opacity-50' : '',
            props.class ?? ''
        ].filter(Boolean).join(' '));

        return h('div', { class: () => shell() },
            Show({
                get when() { return props.leading !== undefined; },
                children: () => Icon({ get name() { return props.leading!; }, get size() { return 18; }, class: 'shrink-0 text-faint' })
            }),
            h('input',
                {
                    class: 'h-full min-w-0 flex-1 bg-transparent text-ui-input text-text outline-none placeholder:text-faint',
                    dir: 'auto',
                    ref: (element: HTMLInputElement) => field = element,
                    id: () => props.id,
                    type: () => props.type ?? 'text',
                    value: () => props.value,
                    placeholder: () => props.placeholder,
                    disabled: () => props.disabled === true,
                    autofocus: () => props.autofocus === true,
                    autocomplete: () => props.autocomplete,
                    inputmode: () => props.inputmode,
                    enterkeyhint: () => props.enterkeyhint,
                    maxlength: () => props.maxlength,
                    'aria-invalid': () => props.invalid === true,
                    'aria-describedby': () => props.describedBy,
                    'aria-label': () => props.label,
                    onInput: (event: InputEvent) => props.onInput((event.target as HTMLInputElement).value),
                    onKeydown: (event: KeyboardEvent) =>
                    {
                        if (event.key === 'Enter' && props.onEnter !== undefined)
                        {
                            event.preventDefault();
                            props.onEnter();
                        }
                        if (event.key === 'Escape' && props.clearable === true && props.value !== '')
                        {
                            event.preventDefault();
                            event.stopPropagation();
                            props.onInput('');
                        }
                    },
                    onFocus: () => props.onFocus?.(),
                    onBlur: () => props.onBlur?.()
                }
            ),
            Show({
                get when() { return props.clearable === true && props.value !== ''; },
                children: () => h('button',
                    {
                        type: 'button',
                        class: 'flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-faint hover:bg-raised hover:text-text coarse:h-11 coarse:w-11',
                        'aria-label': () => locale.t('common.clear'),
                        onClick: () =>
                        {
                            props.onInput('');
                            field?.focus();
                        }
                    },
                    Icon({ name: 'close', get size() { return 16; } })
                )
            })
        );
    });
}
