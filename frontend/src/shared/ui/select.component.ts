import { Portal, createSignal, createMemo, onMount, h, Show, For, componentScope } from 'azerothjs';

import Icon from '../icons/icon.component.ts';
import type { IconName } from '../icons/registry.ts';
import { boxOf, place, viewportOf } from '../lib/anchor.ts';

export interface SelectOption
{
    value: string;
    label: string;
    image?: string;
    lang?: string;
}

let serial = 0;

/**
 * How the select is drawn. `plain` follows the app's theme; `night` sits on the dark night screens
 * (the `night` colours in tokens.css), where the theme's surfaces would look out of place. `glass` has
 * no surface of its own and white ink, for a select laid inside a dark `LiquidGlass`. `daisy` is drawn
 * with daisyUI's `night` theme, for the pages built on it; its list opens in a portal, outside the page,
 * so it names that theme itself.
 */
export type SelectLook = 'plain' | 'night' | 'glass' | 'daisy';

const LOOK: Record<SelectLook, { trigger: string; idle: string; open: string; chevron: string; chevronOpen: string; list: string; option: string; tick: string; theme?: string }> = {
    plain: {
        trigger: 'rounded-control bg-sunk text-text',
        idle: 'border-line hover:border-line-strong',
        open: 'border-accent',
        chevron: 'text-muted',
        chevronOpen: 'text-accent',
        list: 'rounded-panel border-line-strong bg-lifted',
        option: 'rounded-control text-text data-[active=true]:bg-raised',
        tick: 'text-accent'
    },
    night: {
        trigger: [
            'rounded-[1rem] text-night-ink',
            'bg-[linear-gradient(90deg,#2a4070_0%,#1c2c4b_30%,#1a2842_50%,#243e70_80%,#17284b_100%)]',
            'shadow-[inset_0_1px_0_rgb(255_255_255/8%)]',
            'hover:brightness-125 hover:shadow-[inset_0_1px_0_rgb(255_255_255/12%),0_0_0_3px_rgb(59_130_246/18%)]',
            'active:scale-[0.97] active:brightness-110'
        ].join(' '),
        idle: 'border-white/10 hover:border-night-bright/50',
        open: 'border-night-bright',
        chevron: 'text-night-soft',
        chevronOpen: 'text-night-bright',
        list: 'rounded-[1rem] border-white/12 bg-[#0d1830]',
        option: 'rounded-[0.7rem] text-night-ink data-[active=true]:bg-white/8',
        tick: 'text-night-bright'
    },
    daisy: {
        theme: 'night',
        trigger: 'rounded-field bg-base-100 text-base-content hover:bg-base-200',
        idle: 'border-base-content/20 hover:border-base-content/40',
        open: 'border-primary',
        chevron: 'text-base-content/60',
        chevronOpen: 'text-primary',
        list: 'rounded-box border-base-content/10 bg-base-200 text-base-content shadow-xl',
        option: 'rounded-field text-base-content data-[active=true]:bg-base-content/10',
        tick: 'text-primary'
    },
    glass: {
        trigger: [
            'rounded-full bg-transparent font-medium tracking-tight text-white',
            'hover:bg-white/[0.08] active:bg-white/[0.12]'
        ].join(' '),
        idle: 'border-transparent',
        open: 'border-transparent bg-white/[0.08]',
        chevron: 'text-neutral-400',
        chevronOpen: 'text-white',
        list: 'rounded-[1.25rem] border-white/10 bg-neutral-900/85 backdrop-blur-xl',
        option: 'rounded-full text-white data-[active=true]:bg-white/[0.08]',
        tick: 'text-white'
    }
};

export default function Select(props: {
    label: string;
    value: string;
    options: readonly SelectOption[];
    hint?: string;
    hideLabel?: boolean;
    /**
     * Shows only this icon on the trigger, square, in place of the chosen option's picture and name.
     * The name is still read out, so a screen reader hears what is chosen.
     */
    icon?: IconName;
    disabled?: boolean;
    invalid?: boolean;
    describedBy?: string;
    class?: string;
    look?: SelectLook;
    onChange: (value: string) => void;
})
{
    return componentScope(() =>
    {
        serial += 1;
        const id = `select-${ serial }`;
        const [open, setOpen] = createSignal(false);
        const [active, setActive] = createSignal(0);
        const [at, setAt] = createSignal({ x: 0, y: 0, width: 0, placed: false });
        let trigger: HTMLElement | null = null;
        let list: HTMLElement | null = null;
        let stop: (() => void) | null = null;
        const chosen = createMemo(() => props.options.find((one) => one.value === props.value) ?? props.options[0]);
        const look = () => LOOK[props.look ?? 'plain'];
        const rows = createMemo(() => props.options.map((one, index) => ({ ...one, index })));
        const reveal = () =>
        {
            requestAnimationFrame(() => list?.querySelector(`[data-index="${ active() }"]`)?.scrollIntoView({ block: 'nearest' }));
        };

        const settle = () =>
        {
            if (trigger === null || list === null)
            {
                return;
            }

            const box = boxOf(trigger);
            const width = Math.max(box.width, list.offsetWidth);
            const spot = place(box, { width, height: list.offsetHeight }, viewportOf(), { side: 'bottom', align: 'start', gap: 6, padding: 8 });

            setAt.set({ x: spot.x, y: spot.y, width, placed: true });
            list.focus({ preventScroll: true });
            reveal();
        };

        const close = (refocus: boolean) =>
        {
            setOpen.set(false);
            setAt.set({ ...at(), placed: false });
            stop?.();
            stop = null;

            if (refocus)
            {
                trigger?.focus();
            }
        };

        const show = () =>
        {
            if (props.disabled === true || open() || props.options.length === 0)
            {
                return;
            }

            setActive.set(Math.max(0, props.options.findIndex((one) => one.value === props.value)));
            setOpen.set(true);
            requestAnimationFrame(settle);

            const outside = (event: PointerEvent) =>
            {
                const target = event.target as Node | null;

                if (target !== null && (trigger?.contains(target) === true || list?.contains(target) === true))
                {
                    return;
                }
                close(false);
            };

            const moved = (event: Event) =>
            {
                if (event.target instanceof Node && list?.contains(event.target) === true)
                {
                    return;
                }
                close(false);
            };

            document.addEventListener('pointerdown', outside, true);
            window.addEventListener('scroll', moved, true);
            window.addEventListener('resize', moved);

            stop = () =>
            {
                document.removeEventListener('pointerdown', outside, true);
                window.removeEventListener('scroll', moved, true);
                window.removeEventListener('resize', moved);
            };
        };

        const pick = (index: number) =>
        {
            const one = props.options[index];

            if (one !== undefined && one.value !== props.value)
            {
                props.onChange(one.value);
            }
            close(true);
        };

        const move = (index: number) =>
        {
            setActive.set(Math.min(Math.max(index, 0), props.options.length - 1));
            reveal();
        };

        const seek = (letter: string) =>
        {
            const count = props.options.length;

            for (let step = 1; step <= count; step += 1)
            {
                const index = (active() + step) % count;

                if (props.options[index].label.toLocaleLowerCase().startsWith(letter))
                {
                    move(index);
                    return;
                }
            }
        };

        const onTrigger = (event: KeyboardEvent) =>
        {
            if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key))
            {
                event.preventDefault();
                show();
            }
        };

        const onList = (event: KeyboardEvent) =>
        {
            if (event.key === 'ArrowDown')
            {
                event.preventDefault();
                move(active() + 1);
            }
            else if (event.key === 'ArrowUp')
            {
                event.preventDefault();
                move(active() - 1);
            }
            else if (event.key === 'Home' || event.key === 'PageUp')
            {
                event.preventDefault();
                move(0);
            }
            else if (event.key === 'End' || event.key === 'PageDown')
            {
                event.preventDefault();
                move(props.options.length - 1);
            }
            else if (event.key === 'Enter' || event.key === ' ')
            {
                event.preventDefault();
                pick(active());
            }
            else if (event.key === 'Escape')
            {
                event.preventDefault();
                close(true);
            }
            else if (event.key === 'Tab')
            {
                close(false);
            }
            else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey)
            {
                seek(event.key.toLocaleLowerCase());
            }
        };
        onMount(() => {
            return () => stop?.();
        });

        return h('div', { class: () => [ 'flex min-w-0 flex-col gap-1.5', props.class ?? '' ].filter(Boolean).join(' ') },
            h('span',
                {
                    id: () => `${ id }-label`,
                    class: () => props.hideLabel === true ? 'sr-only' : 'text-ui-sm font-semibold text-text'
                },
                () => props.label
            ),
            h('button',
                {
                    type: 'button',
                    'aria-haspopup': 'listbox',
                    ref: (element: HTMLButtonElement) => trigger = element,
                    class: () => [
                        'flex h-11 min-w-0 cursor-pointer items-center gap-2 border text-start text-ui-md transition-[color,background-color,border-color,box-shadow,filter,scale] duration-150 disabled:cursor-not-allowed disabled:opacity-50',
                        props.icon === undefined ? 'w-full px-3' : 'w-11 justify-center px-0',
                        look().trigger,
                        open()
                            ? look().open
                            : props.invalid === true ? 'border-danger' : look().idle
                    ].join(' '),
                    'aria-expanded': () => open(),
                    'aria-controls': () => open() ? `${ id }-list` : undefined,
                    'aria-labelledby': () => `${ id }-label ${ id }-value`,
                    'aria-describedby': () => props.describedBy ?? (props.hint === undefined ? undefined : `${ id }-hint`),
                    'aria-invalid': () => props.invalid === true,
                    disabled: () => props.disabled === true,
                    onClick: () => open() ? close(true) : show(),
                    onKeydown: onTrigger
                },
                Show({
                    get when() { return props.icon !== undefined; },
                    children: () => Icon({ get name() { return props.icon as IconName; }, size: 24, class: 'shrink-0 stroke-1' })
                }),
                Show({
                    get when() { return props.icon === undefined && chosen()?.image !== undefined; },
                    children: () => h('img',
                        {
                            alt: '',
                            width: '20',
                            height: '15',
                            class: 'h-3.75 w-5 shrink-0 rounded-[2px] object-cover shadow-1',
                            src: () => chosen()?.image
                        }
                    )
                }),
                h('span',
                    {
                        class: () => props.icon === undefined ? 'min-w-0 flex-1 truncate' : 'sr-only',
                        dir: 'auto',
                        id: () => `${ id }-value`,
                        lang: () => chosen()?.lang
                    },
                    () => chosen()?.label ?? ''
                ),
                Show({
                    get when() { return props.icon === undefined; },
                    children: () => Icon({
                        name: 'chevron-down',
                        get size() { return 16; },
                        get class()
                        {
                            return open()
                                ? `shrink-0 rotate-180 transition-transform duration-150 ${ look().chevronOpen }`
                                : `shrink-0 transition-transform duration-150 ${ look().chevron }`;
                        }
                    })
                })
            ),
            Show({
                get when() { return props.hint !== undefined; },
                children: () => h('p', { class: 'text-ui-xs text-muted', id: () => `${ id }-hint` }, props.hint)
            }),
            Show({
                get when() { return open(); },
                children: () => Portal({
                    children: () => h('div', { class: 'anchor-root fixed inset-0 z-(--z-anchor) pointer-events-none', 'data-theme': () => look().theme },
                        h('ul',
                            {
                                role: 'listbox',
                                tabindex: '-1',
                                class: () => `${ look().list } absolute left-(--x) top-(--y) min-inline-(--w) max-inline-[calc(100vw-1rem)] max-block-[min(18rem,50dvh)] overflow-y-auto overscroll-contain border p-1 [box-shadow:var(--shadow-2)] pointer-events-auto opacity-0 [outline:none] data-[placed=true]:opacity-100 data-[placed=true]:[animation:tooltip-in_120ms_var(--ease-ui)_both] motion-reduce:data-[placed=true]:animate-none`,
                                ref: (element: HTMLUListElement) => list = element,
                                id: () => `${ id }-list`,
                                'data-placed': () => at().placed ? 'true' : 'false',
                                style: () =>
                                {
                                    const atNow = at();
                                    return `--x: ${ atNow.x }px; --y: ${ atNow.y }px; --w: ${ atNow.width }px`;
                                },
                                'aria-labelledby': () => `${ id }-label`,
                                'aria-activedescendant': () => `${ id }-option-${ active() }`,
                                onKeydown: onList
                            },
                            For({
                                get each() { return rows(); },
                                key: (one) => one.value,
                                children: (one) => h('li',
                                    {
                                        role: 'option',
                                        class: () => `${ look().option } flex min-block-10 cursor-pointer items-center gap-2 px-3 text-[length:var(--text-ui-md)] aria-selected:font-semibold coarse:min-block-11`,
                                        id: () => `${ id }-option-${ one().index }`,
                                        'data-index': () => one().index,
                                        'data-active': () => one().index === active() ? 'true' : undefined,
                                        'aria-selected': () => one().value === props.value,
                                        onPointermove: () => setActive.set(one().index),
                                        onClick: () => pick(one().index)
                                    },
                                    Show({
                                        get when() { return one().image !== undefined; },
                                        children: () => h('img',
                                            {
                                                alt: '',
                                                width: '20',
                                                height: '15',
                                                class: 'h-3.75 w-5 shrink-0 rounded-[2px] object-cover shadow-1',
                                                src: () => one().image
                                            }
                                        )
                                    }),
                                    h('span', { class: 'min-w-0 flex-1 truncate', dir: 'auto', lang: () => one().lang },
                                        () => one().label
                                    ),
                                    Show({
                                        get when() { return one().value === props.value; },
                                        children: () => Icon({
                                            name: 'selected',
                                            get size() { return 16; },
                                            get class() { return `shrink-0 ${ look().tick }`; }
                                        })
                                    })
                                )
                            })
                        )
                    )
                })
            })
        );
    });
}
