import { For, Show, componentScope } from 'azerothjs';

import Icon from '../icons/icon.component.ts';
import type { IconName } from '../icons/registry.ts';
import Rail from './rail.ts';
import { button, div, img, span } from './tags.ts';
import { useLocale } from '../i18n/locale.store.ts';

export interface ChoiceCard
{
    id: string;
    label: string;
    /** A picture file for the card, such as a game's own icon. */
    picture?: string;
    /** An icon, for a card with no picture of its own (an "every one" choice). */
    icon?: IconName;
    /** Worn in the card's corner: a number, such as how many are earned in that game, or a range already written out. */
    count?: number | string;
}

/**
 * One of a few things to look at, picked from cards in a row that slides sideways: each card a picture
 * over its name, the one picked lit. Wider than a chip, for choices a picture tells apart at a glance
 * (which game). The row glides when flicked and settles on a card.
 */
export default function ChoiceCards(props: {
    items: ChoiceCard[];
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
            inner: 'snap-mandatory',
            get class() { return props.class; },
            children: () => For({
                get each() { return props.items; },
                key: (item) => item.id,
                children: (item) => div('shrink-0 snap-start',
                    button(
                        {
                            type: 'button',
                            'aria-pressed': () => props.value === item().id,
                            class: () => [
                                'relative flex w-24 cursor-pointer flex-col items-center gap-2 rounded-tile border px-2 py-3 text-center transition-colors duration-150 active:scale-[0.98]',
                                props.value === item().id
                                    ? 'border-accent/60 bg-accent/15 text-accent'
                                    : 'border-line bg-field text-muted hover:border-line-strong hover:text-text'
                            ].join(' '),
                            onClick: () => props.onChange(item().id)
                        },
                        Show({
                            get when() { return item().picture !== undefined; },
                            fallback: () => span('flex h-10 w-10 items-center justify-center',
                                Show({
                                    get when() { return item().icon !== undefined; },
                                    children: () => Icon({ get name() { return item().icon!; }, get size() { return 26; } })
                                })
                            ),
                            children: () => img({
                                alt: '',
                                loading: 'lazy',
                                decoding: 'async',
                                draggable: 'false',
                                class: 'block h-10 w-10 select-none object-contain',
                                src: () => item().picture
                            })
                        }),
                        span('w-full truncate text-ui-sm font-semibold', () => item().label),
                        Show({
                            get when() { return item().count !== undefined; },
                            children: () => span(
                                () => [
                                    'tally absolute end-1.5 top-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-ui-2xs font-bold',
                                    props.value === item().id ? 'bg-accent/25 text-text' : 'bg-raised text-muted'
                                ].join(' '),
                                () => { const count = item().count!; return typeof count === 'number' ? locale.n(count) : count; }
                            )
                        })
                    )
                )
            })
        });
    });
}
