import { h, Show, componentScope } from 'azerothjs';
import type { Child } from 'azerothjs';

import { useLocale } from '../../stores/locale.store.ts';

export default function Field(props: {
    children?: Child;
    id: string;
    label: string;
    hint?: string;
    error?: string | null;
    optional?: boolean;
    class?: string;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();

        return h('div', { class: () => [ 'flex flex-col gap-1.5', props.class ?? '' ].filter(Boolean).join(' ') },
            h('label',
                {
                    class: 'flex items-baseline justify-between gap-3 text-ui-sm font-semibold text-text',
                    for: () => props.id
                },
                h('span', {}, () => props.label),
                Show({
                    get when() { return props.optional === true; },
                    children: () => h('span', { class: 'text-ui-xs font-normal text-faint' },
                        () => locale.t('common.optional')
                    )
                })
            ),
            () => props.children,
            Show({
                get when() { return props.error !== undefined && props.error !== null; },
                fallback: () => Show({
                    get when() { return props.hint !== undefined; },
                    children: () => h('p', { class: 'text-ui-xs text-muted', id: () => `${ props.id }-hint` },
                        () => props.hint
                    )
                }),
                children: () => h('p', { class: 'text-ui-xs font-medium text-danger', role: 'alert', id: () => `${ props.id }-error` },
                    props.error
                )
            })
        );
    });
}
