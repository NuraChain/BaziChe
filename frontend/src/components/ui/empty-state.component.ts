import { createMemo, h, Show, componentScope } from 'azerothjs';
import type { NavigateTarget } from 'azerothjs';

import Icon from '../../icons/icon.component.ts';
import type { IconName } from '../../icons/registry.ts';
import Button from './button.component.ts';

export default function EmptyState(props: {
    icon?: IconName;
    title: string;
    lead?: string;
    action?: string;
    to?: NavigateTarget;
    tone?: 'accent' | 'live';
    wayBack?: boolean;
    heading?: boolean;
    class?: string;
    onAction?: () => void;
})
{
    return componentScope(() =>
    {
        const wayBack = createMemo(() => props.wayBack === true);
        const heading = createMemo(() => props.heading === true);
        const title = createMemo(() => props.title);

        return h('div',
            {
                class: () => [ 'flex flex-col items-center px-6 py-10 text-center', props.class ?? '' ].filter(Boolean).join(' ')
            },
            Show({
                get when() { return props.icon !== undefined; },
                children: () => h('span',
                    {
                        class: 'empty-art relative block inline-34 block-27 mbe-5 [--tone:var(--accent)] data-[tone=live]:[--tone:var(--live)] before:absolute before:[inset:-12%_-18%] before:[background:radial-gradient(closest-side,color-mix(in_oklab,var(--tone)_24%,transparent),transparent_72%)]',
                        'aria-hidden': 'true',
                        'data-tone': () => props.tone ?? 'accent'
                    },
                    h('span',
                        {
                            class: 'empty-art-card absolute left-[0.9rem] top-[0.55rem] inline-10 block-[3.4rem] rotate-[-14deg] rounded-[0.45rem] border border-line-strong [background:linear-gradient(160deg,var(--lifted),var(--field))] [box-shadow:0_8px_18px_-10px_rgb(0_0_0/0.8)]'
                        }
                    ),
                    h('span',
                        {
                            class: 'empty-art-card absolute left-auto right-[0.9rem] top-[1.1rem] inline-10 block-[3.4rem] rotate-[13deg] rounded-[0.45rem] border border-line-strong [background:linear-gradient(160deg,var(--lifted),var(--field))] [box-shadow:0_8px_18px_-10px_rgb(0_0_0/0.8)]'
                        }
                    ),
                    h('span',
                        {
                            class: 'absolute z-1 left-1/2 top-1/2 flex items-center justify-center inline-15 block-15 [translate:-50%_-50%] rounded-[999px] border border-(--tone)/45 text-(--tone) [background:color-mix(in_oklab,var(--tone)_16%,var(--field))] [box-shadow:0_0_26px_-6px_var(--tone)]'
                        },
                        Icon({ get name() { return props.icon!; }, get size() { return 26; } })
                    )
                )
            }),
            Show({
                get when() { return heading(); },
                fallback: () => h('p', { class: 'title text-balance text-ui-xl text-text' }, () => title()),
                children: () => h('h1', { class: 'title text-balance text-ui-xl text-text' }, () => title())
            }),
            Show({
                get when() { return props.lead !== undefined; },
                children: () => h('p', { class: 'mt-1.5 max-w-[34ch] text-balance text-ui-base text-muted' },
                    props.lead
                )
            }),
            Show({
                get when() { return props.action !== undefined; },
                children: () => h('div', { class: 'mt-5', 'data-way-back': () => wayBack() ? '' : undefined },
                    Button({
                        get variant() { return wayBack() ? 'outline' : 'primary'; },
                        size: 'md',
                        get to() { return props.to; },
                        get onClick() { return props.onAction; },
                        children: () => props.action
                    })
                )
            })
        );
    });
}
