import { For, h, Show, componentScope } from 'azerothjs';

import Chip from './chip.component.ts';
import Rail from './rail.component.ts';
import type { IconName } from '../../icons/registry.ts';
import { useLocale } from '../../stores/locale.store.ts';

export interface FilterItem
{
    id: string;
    label: string;
    icon?: IconName;
    count?: number;
}

export default function FilterBar(props: {
    items: FilterItem[];
    value: string;
    label: string;
    class?: string;
    onChange: (id: string) => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();

        return Rail({
            get label() { return props.label; },
            bleed: true,
            get class() { return props.class; },
            children: () => For({
                get each() { return props.items; },
                key: (item) => item.id,
                children: (item) => h('div', { class: 'shrink-0 snap-start' },
                    Chip({
                        get icon() { return item().icon; },
                        get selected() { return props.value === item().id; },
                        onClick: () => props.onChange(item().id),
                        children: () => [
                            h('span', {}, () => item().label),
                            Show({
                                get when() { return item().count !== undefined; },
                                children: () => h('span',
                                    {
                                        class: () => [
                                            'tally inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-ui-2xs font-bold',
                                            props.value === item().id
                                                ? 'bg-accent/25 text-text'
                                                : 'bg-raised text-muted'
                                        ].join(' ')
                                    },
                                    () => locale.n(item().count!)
                                )
                            })
                        ]
                    })
                )
            })
        });
    });
}
