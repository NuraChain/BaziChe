import { createMemo, h, For, componentScope } from 'azerothjs';

import Tooltip from '../../../shared/ui/tooltip.component.ts';

export interface DayCount
{
    day: string;
    count: number;
    said: string;
}

/**
 * The last days as columns as tall as each day's count against the busiest, the newest in the accent
 * and the rest recessive. Each says its day and count under a pointer or a held finger, and the list
 * says every one of them to a screen reader.
 */
export default function DayColumns(props: { days: DayCount[]; label: string; class?: string })
{
    return componentScope(() =>
    {
        const most = createMemo(() => Math.max(1, ...props.days.map((one) => one.count)));
        const newest = createMemo(() => props.days.at(-1)?.day ?? '');

        return h('div', { 'data-days': true, class: () => props.class },
            h('ol', { class: 'sr-only', 'aria-label': () => props.label },
                For({
                    get each() { return props.days; },
                    key: (one) => one.day,
                    children: (one) => h('li', {}, () => one().said)
                })
            ),
            h('div', { class: 'flex h-10 items-end gap-0.5 border-b border-line', 'aria-hidden': 'true' },
                For({
                    get each() { return props.days; },
                    key: (one) => one.day,
                    children: (one) => h('div', { class: 'flex h-full max-w-6 min-w-0 flex-1 items-end' },
                        Tooltip({
                            get label() { return one().said; },
                            class: 'flex h-full w-full items-end',
                            children: () => h('span',
                                {
                                    class: () => `w-full rounded-t ${ one().day === newest() ? 'bg-accent' : 'bg-line-strong' }`,
                                    style: () => `height: ${ (one().count / most()) * 100 }%`,
                                    'data-day': () => one().day,
                                    'data-count': () => one().count
                                }
                            )
                        })
                    )
                })
            )
        );
    });
}
