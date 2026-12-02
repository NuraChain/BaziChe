import { h, componentScope } from 'azerothjs';

import Button from './button.component.ts';
import type { IconName } from '../../icons/registry.ts';

export default function LoadMore(props: { label: string; loading?: boolean; icon?: IconName; class?: string; onMore: () => void })
{
    return componentScope(() =>
    {
        return h('div', { class: () => [ 'flex justify-center pt-3', props.class ?? '' ].filter(Boolean).join(' ') },
            Button({
                variant: 'outline',
                get leading() { return props.icon ?? 'chevron-down'; },
                get loading() { return props.loading === true; },
                class: 'min-w-[12rem]',
                get onClick() { return props.onMore; },
                children: () => props.label
            })
        );
    });
}
