import type { Child, NavigateTarget } from 'azerothjs';
import { Link, h, Show, componentScope } from 'azerothjs';

import Icon from '../../icons/icon.component.ts';

export default function SectionHeading(props: { title: string; more?: string; to?: NavigateTarget; actions?: Child; id?: string; class?: string })
{
    return componentScope(() =>
    {
        return h('div',
            {
                class: () => [ 'mb-3 flex min-h-11 items-center justify-between gap-3', props.class ?? '' ].filter(Boolean).join(' ')
            },
            h('h2', { class: 'min-w-0 flex-1 truncate font-ui text-ui-lg font-semibold text-text', id: () => props.id },
                () => props.title
            ),
            Show({
                get when() { return props.actions !== undefined; },
                children: () => h('span', { class: 'flex shrink-0 items-center gap-1' }, props.actions)
            }),
            Show({
                get when() { return props.more !== undefined && props.to !== undefined; },
                children: () => Link({
                    get to() { return props.to!; },
                    class: '-me-2 flex min-h-11 items-center gap-0.5 px-2 text-ui-sm font-semibold text-accent hover:underline',
                    children: () => [
                        () => props.more,
                        Icon({ name: 'chevron-right', get size() { return 14; }, class: 'icon-flip' })
                    ]
                })
            })
        );
    });
}
