import { untrack, createEffect, onMount, h, For, componentScope } from 'azerothjs';

import { dragScroll } from '../lib/drag-scroll.ts';
import { revealIn, whenResized } from '../lib/reveal.ts';
import { useDevice } from '../stores/device.store.ts';
import { useLocale } from '../i18n/locale.store.ts';
import Icon from '../icons/icon.component.ts';
import type { IconName } from '../icons/registry.ts';
import TabCount from './tab-count.ts';

export interface TabItem
{
    id: string;
    label: string;
    count?: number;
    /** In the `box` look, the tab is this icon alone, its label read out and shown on hover. */
    icon?: IconName;
}

export default function Tabs(props: {
    items: TabItem[];
    value: string;
    label: string;
    onChange: (id: string) => void;
    class?: string;
    /**
     * `line`, the app's own, underlines the tab chosen; `box` sets the tabs side by side in a sunken
     * box, the chosen one raised, for a few ways of doing one thing (the onboarding's sheets).
     */
    look?: 'line' | 'box';
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const device = useDevice();

        let list: HTMLElement | null = null;
        const boxed = props.look === 'box';

        /**
         * The selected tab is never off screen, whatever the strip has room for.
         *
         * The strip has always scrolled - `overflow-x-auto` with the scrollbar hidden - and that is
         * exactly why nothing said it did: five tabs at 390 put the last two past the edge with no
         * scrollbar, no fade and no hint, so a page opened on its fifth tab showed a strip whose
         * selected item was somewhere to the right, though nothing overflows the PAGE.
         *
         * A tab already in view is left where it is: scrolling a strip that did not need scrolling is its
         * own small confusion. Sideways only, because `scrollIntoView` moves the page as well. And once the
         * tabs are drawn as well as when another is chosen: the choice is known before the tabs are, so a
         * page opened on a later tab revealed nothing (a group's Permissions, the sixth, at 390). And
         * whenever a tab changes size: Friends opened on Groups at 390 drew a strip that just fitted,
         * then the counts came and pushed Groups half out of sight.
         */
        const reveal = (id: string, behavior: ScrollBehavior) =>
        {
            const tab = list?.querySelector<HTMLElement>(`[data-tab='${ id }']`) ?? null;

            if (list !== null && tab !== null)
            {
                revealIn(list, tab, 0, behavior);
            }
        };
        createEffect(() => {
            const selected = props.value;

            if (selected !== '')
            {
                untrack(() => reveal(selected, device.reducedMotion() ? 'auto' : 'smooth'));
            }
        });
        onMount(() => {
            if (props.value !== '')
            {
                reveal(props.value, 'instant');
            }
            if (list === null)
            {
                return undefined;
            }
            const undrag = dragScroll(list);
            const unwatch = whenResized(list, () => reveal(props.value, 'instant'));

            return () =>
            {
                undrag();
                unwatch();
            };
        });
        const move = (from: string, step: number) =>
        {
            const index = props.items.findIndex((item) => item.id === from);
            const next = props.items[(index + step + props.items.length) % props.items.length];
            props.onChange(next.id);
            list?.querySelector<HTMLElement>(`[data-tab='${ next.id }']`)?.focus();
            reveal(next.id, device.reducedMotion() ? 'auto' : 'smooth');
        };

        return h('div',
            {
                role: 'tablist',
                ref: (element: HTMLDivElement) => list = element,
                class: () => [ boxed ? 'flex gap-1 rounded-control bg-sunk p-1' : 'flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none]', props.class ?? '' ].filter(Boolean).join(' '),
                'aria-label': () => props.label
            },
            For({
                get each() { return props.items; },
                key: (item) => item.id,
                children: (item) =>
                {
                    // A box tab with an icon shows only the icon; its name is still what it is called.
                    const iconOnly = () => boxed ? item().icon : undefined;

                    return h('button',
                        {
                            type: 'button',
                            role: 'tab',
                            'data-tab': () => item().id,
                            'aria-label': () => iconOnly() === undefined ? undefined : item().label,
                            title: () => iconOnly() === undefined ? undefined : item().label,
                            class: () => [
                                'flex h-11 cursor-pointer items-center text-ui-base font-semibold transition-colors duration-150',
                                boxed
                                    ? `min-w-0 grow justify-center gap-2 rounded-[calc(var(--radius-control)-2px)] ${ props.value === item().id ? 'bg-raised text-text shadow-1' : 'text-muted hover:bg-raised/50 hover:text-text' }`
                                    : `relative shrink-0 gap-1.5 whitespace-nowrap px-3 ${ props.value === item().id ? 'text-text' : 'text-muted hover:text-text' }`
                            ].join(' '),
                            'aria-selected': () => props.value === item().id,
                            tabindex: () => props.value === item().id ? 0 : -1,
                            onClick: () => props.onChange(item().id),
                            onKeydown: (event: KeyboardEvent) =>
                            {
                                if (event.key === 'ArrowRight' || event.key === 'ArrowLeft')
                                {
                                    event.preventDefault();
                                    const forward = (event.key === 'ArrowRight') === (locale.dir() === 'ltr');
                                    move(item().id, forward ? 1 : -1);
                                }
                            }
                        },
                        () => { const icon = iconOnly(); return icon === undefined ? item().label : Icon({ name: icon, size: 20 }); },
                        TabCount({ get count() { return item().count; } }),
                        boxed ? null : h('span',
                            {
                                'aria-hidden': 'true',
                                class: () => [
                                    'absolute inset-x-2 bottom-0 h-0.5 rounded-full transition-all duration-200',
                                    props.value === item().id ? 'bg-accent' : 'bg-transparent'
                                ].join(' ')
                            }
                        )
                    );
                }
            })
        );
    });
}
