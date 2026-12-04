import { createMemo, createSignal, h, Show, componentScope } from 'azerothjs';

import Icon from '../icons/icon.component.ts';
import type { IconName } from '../icons/registry.ts';
import { useLocale } from '../i18n/locale.store.ts';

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
        const [shown, setShown] = createSignal(false);
        const secret = createMemo(() => props.type === 'password');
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
                    // A password, and an empty box, read in the page's direction: dots carry none of their own,
                    // and `auto` lays an empty box, placeholder and caret included, left to right in a
                    // right-to-left page. Once something is typed, the words decide.
                    dir: () => secret() || props.value === '' ? locale.dir() : 'auto',
                    ref: (element: HTMLInputElement) => field = element,
                    id: () => props.id,
                    type: () => secret() && shown() ? 'text' : props.type ?? 'text',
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
                get when() { return secret(); },
                // No box of its own, so the eye sits at the field's edge like the leading icon; the
                // field's full height is what a finger presses.
                children: () => h('button',
                    {
                        type: 'button',
                        class: 'flex h-full shrink-0 cursor-pointer items-center justify-center text-faint transition-colors duration-150 hover:text-text',
                        'aria-label': () => locale.t(shown() ? 'common.hidePassword' : 'common.showPassword'),
                        'aria-pressed': () => shown(),
                        'aria-controls': () => props.id,
                        disabled: () => props.disabled === true,
                        onClick: () =>
                        {
                            setShown.set(!shown());
                            field?.focus();
                        }
                    },
                    Icon({ get name() { return shown() ? 'hide' as const : 'show' as const; }, get size() { return 18; } })
                )
            }),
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
