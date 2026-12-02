import { h, Show, componentScope } from 'azerothjs';

export default function Switch(props: {
    checked: boolean;
    label: string;
    description?: string;
    disabled?: boolean;
    class?: string;
    onChange: (checked: boolean) => void;
})
{
    return componentScope(() =>
    {
        return h('button',
            {
                type: 'button',
                role: 'switch',
                'aria-checked': () => props.checked,
                class: () => [
            'flex min-h-11 w-full cursor-pointer items-center justify-between gap-4 rounded-tile px-1 py-1.5 text-start',
            props.disabled === true ? 'cursor-not-allowed opacity-50' : '',
            props.class ?? ''
        ].filter(Boolean).join(' '),
                disabled: () => props.disabled === true,
                onClick: () => props.disabled === true ? undefined : props.onChange(!props.checked)
            },
            h('span', { class: 'flex min-w-0 flex-col' },
                h('span', { class: 'text-ui-md font-semibold text-text' }, () => props.label),
                Show({
                    get when() { return props.description !== undefined; },
                    children: () => h('span', { class: 'text-ui-sm text-muted' }, props.description)
                })
            ),
            h('span',
                {
                    'aria-hidden': 'true',
                    class: () => [
                        'relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200',
                        props.checked ? 'bg-accent-fill' : 'bg-line-strong'
                    ].join(' ')
                },
                h('span',
                    {
                        class: () => [
                            'absolute top-1 h-5 w-5 rounded-full bg-accent-ink shadow-1 transition-all duration-200',
                            props.checked ? 'start-6' : 'start-1'
                        ].join(' ')
                    }
                )
            )
        );
    });
}
