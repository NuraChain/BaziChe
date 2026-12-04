import { h, For, Show, componentScope } from 'azerothjs';

import Icon from '../icons/icon.component.ts';
import type { IconName } from '../icons/registry.ts';

export interface SegmentItem
{
    id: string;
    label: string;
    icon?: IconName;
}

/**
 * Options keep their whole label and the row slides sideways when they do not fit. They used to
 * shrink and truncate, so on a narrow screen a five-way choice such as the leaderboard's range
 * showed clipped words nobody could read. A picked option is scrolled into view.
 */
export default function Segmented(props: {
    items: SegmentItem[];
    value: string;
    label: string;
    onChange: (id: string) => void;
    block?: boolean;
    class?: string;
})
{
    return componentScope(() =>
    {
        return h('div',
            {
                role: 'group',
                class: () => [
            'rail-x inline-flex max-inline-full items-center gap-0.5 rounded-control border border-line bg-sunk p-0.5 coarse:p-1',
            props.block === true ? '@container w-full' : '',
            props.class ?? ''
        ].filter(Boolean).join(' '),
                'aria-label': () => props.label
            },
            For({
                get each() { return props.items; },
                key: (item) => item.id,
                children: (item) => h('button',
                    {
                        type: 'button',
                        value: () => item().id,
                        class: () => [
                            'flex h-8 shrink-0 grow basis-auto items-center justify-center gap-1.5 whitespace-nowrap rounded-[0.375rem] px-3 text-ui-sm font-semibold transition-colors duration-150 coarse:h-11',
                            props.value === item().id
                                ? 'bg-field text-accent shadow-1 ring-1 ring-inset ring-accent/40'
                                : 'cursor-pointer text-muted hover:text-text'
                        ].join(' '),
                        'aria-pressed': () => props.value === item().id,
                        onClick: (event: MouseEvent) =>
                        {
                            (event.currentTarget as HTMLElement).scrollIntoView({ inline: 'nearest', block: 'nearest' });
                            props.onChange(item().id);
                        }
                    },
                    Show({
                        get when() { return item().icon !== undefined; },
                        children: () => Icon({
                            get name() { return item().icon!; },
                            get size() { return 15; },
                            get class() { return props.block === true ? 'hidden shrink-0 @xs:block' : 'shrink-0'; }
                        })
                    }),
                    h('span', {}, () => item().label)
                )
            })
        );
    });
}
