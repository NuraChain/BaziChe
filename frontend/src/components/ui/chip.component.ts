import { createMemo, Show, h, componentScope } from 'azerothjs';
import type { Child } from 'azerothjs';

import Icon from '../../icons/icon.component.ts';
import type { IconName } from '../../icons/registry.ts';
import { TONE_SOFT, type Tone } from './variants.ts';

export default function Chip(props: {
    children?: Child;
    icon?: IconName;
    selected?: boolean;
    tone?: Tone;
    disabled?: boolean;
    class?: string;
    onClick?: () => void;
})
{
    return componentScope(() =>
    {
        const interactive = createMemo(() => props.onClick !== undefined);
        const shell = createMemo(() => { const interactiveNow = interactive(); return [
            'inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-control border px-3 text-ui-sm font-semibold',
            interactiveNow ? 'coarse:h-11' : '',
            'transition duration-150 ease-[var(--ease-ui)]',
            props.selected === true
                ? 'border-accent/60 bg-accent/15 text-accent'
                : (props.tone !== undefined ? `border-transparent ${ TONE_SOFT[props.tone] }` : 'border-line bg-field text-muted hover:border-line-strong'),
            interactiveNow && props.disabled !== true ? 'cursor-pointer hover:border-accent/60 hover:text-text active:scale-[0.98]' : '',
            props.disabled === true ? 'opacity-50' : '',
            props.class ?? ''
        ].filter(Boolean).join(' '); });

        return Show({
            get when() { return interactive(); },
            fallback: () => h('span', { class: () => shell() },
                Show({
                    get when() { return props.icon !== undefined; },
                    children: () => Icon({ get name() { return props.icon!; }, get size() { return 14; } })
                }),
                () => props.children
            ),
            children: () => h('button',
                {
                    type: 'button',
                    class: () => shell(),
                    'aria-pressed': () => props.selected === true,
                    disabled: () => props.disabled === true,
                    onClick: () => props.onClick?.()
                },
                Show({
                    get when() { return props.icon !== undefined; },
                    children: () => Icon({ get name() { return props.icon!; }, get size() { return 14; } })
                }),
                props.children
            )
        });
    });
}
