import { For, h, Show, componentScope } from 'azerothjs';

import Chip from './chip.ts';
import Icon from '../icons/icon.component.ts';
import Rail from './rail.ts';
import type { IconName } from '../icons/registry.ts';
import { useLocale } from '../i18n/locale.store.ts';

export interface FilterItem
{
    id: string;
    label: string;
    icon?: IconName;
    /** A picture drawn in place of the icon, on a card: a game's own mark. */
    image?: string;
    count?: number;
}

const CARD = 'flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-tile border px-1.5 text-ui-xs font-semibold transition duration-150 ease-[var(--ease-ui)] active:scale-[0.98]';

export default function FilterBar(props: {
    items: FilterItem[];
    value: string;
    label: string;
    class?: string;
    /** `card`: a square tile per item, its picture or icon above its name, where each item has a mark of its own. */
    look?: 'chip' | 'card';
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
                    props.look === 'card'
                        ? h('button',
                            {
                                type: 'button',
                                'aria-pressed': () => props.value === item().id,
                                class: () => `${ CARD } ${ props.value === item().id
                                    ? 'border-accent/60 bg-accent/15 text-accent'
                                    : 'border-line bg-field text-muted hover:border-accent/60 hover:text-text' }`,
                                onClick: () => props.onChange(item().id)
                            },
                            Show({
                                get when() { return item().image; },
                                fallback: () => h('span', { class: 'flex size-8 items-center justify-center' },
                                    Show({
                                        get when() { return item().icon; },
                                        children: (name) => Icon({ get name() { return name(); }, size: 22 })
                                    })
                                ),
                                children: (src) => h('img',
                                    { alt: '', decoding: 'async', draggable: 'false', class: 'size-8 select-none object-contain', src: () => src() }
                                )
                            }),
                            h('span', { class: 'max-w-full truncate' }, () => item().label)
                        )
                        : Chip({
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
