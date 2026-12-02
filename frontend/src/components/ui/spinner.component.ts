import { createMemo, h, componentScope } from 'azerothjs';

export default function Spinner(props: { size?: number; label?: string; class?: string })
{
    return componentScope(() =>
    {
        const size = createMemo(() => props.size ?? 20);

        return h('svg',
            {
                viewBox: '0 0 24 24',
                fill: 'none',
                class: () => [ 'animate-spin motion-reduce:animate-none', props.class ?? '' ].filter(Boolean).join(' '),
                width: () => size(),
                height: () => size(),
                role: () => props.label === undefined ? undefined : 'status',
                'aria-label': () => props.label,
                'aria-hidden': () => props.label === undefined
            },
            h('circle',
                { cx: '12', cy: '12', r: '9', stroke: 'currentColor', 'stroke-opacity': '0.25', 'stroke-width': '2.5' }
            ),
            h('path',
                { d: 'M21 12a9 9 0 0 0-9-9', stroke: 'currentColor', 'stroke-width': '2.5', 'stroke-linecap': 'round' }
            )
        );
    });
}
