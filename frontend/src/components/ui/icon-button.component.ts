import { Link, type NavigateTarget, createMemo, Show, h, componentScope } from 'azerothjs';

import Icon from '../../icons/icon.component.ts';
import type { IconName } from '../../icons/registry.ts';
import type { Side } from '../../lib/anchor.ts';
import Badge from './badge.component.ts';
import Tooltip from './tooltip.component.ts';
import { BUTTON_VARIANT, ICON_BUTTON_SIZE, type ButtonSize, type ButtonVariant } from './variants.ts';

export default function IconButton(props: {
    icon: IconName;
    label: string;
    to?: NavigateTarget;
    variant?: ButtonVariant;
    size?: ButtonSize;
    count?: number;
    tone?: 'accent' | 'danger';
    current?: boolean;
    disabled?: boolean;
    flip?: boolean;
    pressed?: boolean;
    expanded?: boolean;
    tip?: boolean;
    tipSide?: Side;
    class?: string;
    onClick?: () => void;
})
{
    return componentScope(() =>
    {
        const shell = createMemo(() => [
            'relative inline-flex shrink-0 select-none items-center justify-center rounded-control',
            'transition duration-150 ease-[var(--ease-ui)] active:scale-95',
            'disabled:cursor-not-allowed disabled:opacity-50',
            'aria-[current=page]:bg-raised aria-[current=page]:text-accent',
            BUTTON_VARIANT[props.variant ?? 'ghost'],
            ICON_BUTTON_SIZE[props.size ?? 'md'],
            props.disabled === true ? '' : 'cursor-pointer',
            props.class ?? ''
        ].filter(Boolean).join(' '));
        const iconSize = createMemo(() => props.size === 'sm' || props.size === 'xs' ? 17 : (props.size === 'lg' ? 22 : 19));
        const counted = createMemo(() => props.count !== undefined && props.count > 0);

        return Tooltip({
            get label() { return props.label; },
            get side() { return props.tipSide ?? 'bottom'; },
            get class() { return props.tip === false ? 'contents' : ''; },
            children: () => Show({
                get when() { return props.to !== undefined; },
                fallback: () => h('button',
                    {
                        type: 'button',
                        class: () => shell(),
                        'aria-label': () => props.label,
                        'aria-pressed': () => props.pressed,
                        'aria-expanded': () => props.expanded,
                        disabled: () => props.disabled === true,
                        onClick: () => props.disabled === true ? undefined : props.onClick?.()
                    },
                    Icon({
                        get name() { return props.icon; },
                        get size() { return iconSize(); },
                        get class() { return props.flip === true ? 'icon-flip' : ''; }
                    }),
                    Show({
                        get when() { return counted(); },
                        children: () => Badge({
                            get count() { return props.count!; },
                            get tone() { return props.tone ?? 'danger'; },
                            size: 'sm',
                            anchor: true,
                            get label() { return props.label; }
                        })
                    })
                ),
                children: () => Link({
                    get to() { return props.to!; },
                    get class() { return shell(); },
                    get 'aria-label'() { return props.label; },
                    get 'aria-current'() { return props.current === true ? 'page' : undefined; },
                    children: () => [
                        Icon({
                            get name() { return props.icon; },
                            get size() { return iconSize(); },
                            get class() { return props.flip === true ? 'icon-flip' : ''; }
                        }),
                        Show({
                            get when() { return counted(); },
                            children: () => Badge({
                                get count() { return props.count!; },
                                get tone() { return props.tone ?? 'danger'; },
                                size: 'sm',
                                anchor: true,
                                get label() { return props.label; }
                            })
                        })
                    ]
                })
            })
        });
    });
}
