import { h, For, Dynamic, componentScope } from 'azerothjs';

import type { IconNode } from 'lucide';

import { ICONS, type IconName } from './registry.ts';

type Shape = IconNode[number];

export default function Icon(props: {
    name: IconName;
    size?: number;
    class?: string;
})
{
    return componentScope(() =>
    {
        return h('svg',
            {
                viewBox: '0 0 24 24',
                fill: 'none',
                stroke: 'currentColor',
                'stroke-width': '1.75',
                'stroke-linecap': 'round',
                'stroke-linejoin': 'round',
                'aria-hidden': 'true',
                focusable: 'false',
                class: () => props.class,
                width: () => props.size ?? 16,
                height: () => props.size ?? 16
            },
            For({
                get each() { return (ICONS[props.name] ?? []) as Shape[]; },
                key: (shape: Shape, index: number) => `${ props.name }-${ shape[0] }-${ index }`,
                children: (node) => h('g', {},
                    Dynamic({ component: () => node()[0], get props() { return node()[1]; } })
                )
            })
        );
    });
}
