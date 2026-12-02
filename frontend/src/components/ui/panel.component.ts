import { Link, type Child, type NavigateTarget, createMemo, Show, h, componentScope } from 'azerothjs';

import { PANEL_GLOW, PANEL_HOVER, PANEL_PAD, PANEL_STACK, PANEL_TONE, type PanelPad, type PanelStack, type PanelTone } from './variants.ts';

/**
 * The bordered surface every card, notice and settings block in this product is made of.
 *
 * It existed before this, as `Card`, and had ZERO importers for its whole life while the string it
 * renders - `rounded-panel border border-line bg-field p-4` - was hand-written in ten files and a
 * third time as an unused `@utility panel`. Every gate stayed green throughout, because nothing
 * renders what nothing calls. That is the defect this file is the answer to, and
 * `tests/markup.spec.ts` now fails if a primitive here has no caller.
 *
 * Renamed from `Card` because the old name collided with four product components that are not this
 * thing - `GameCard`, `UserCard`, `GroupCard`, `SeatCard` - which is the likeliest reason nobody
 * ever reached for it. `Panel` is the word the design system already uses everywhere else.
 *
 * `madder` is deliberately absent from `PanelTone`. It means a table is playing for something; the
 * destructive colour is `danger`. Leaving it out of the union makes the wrong one unwritable rather
 * than merely discouraged.
 */
export default function Panel(props: {
    children?: Child;
    section?: boolean;
    tone?: PanelTone;
    pad?: PanelPad;
    stack?: PanelStack;
    glow?: boolean;
    to?: NavigateTarget;
    label?: string;
    labelledBy?: string;
    class?: string;
    onClick?: () => void;
})
{
    return componentScope(() =>
    {
        const tone = createMemo(() => props.tone ?? 'field');
        const interactive = createMemo(() => props.to !== undefined || props.onClick !== undefined);
        const shell = createMemo(() => { const toneNow = tone(); return [
            'block rounded-panel text-start text-text',
            PANEL_TONE[toneNow],
            PANEL_PAD[props.pad ?? 'md'],
            PANEL_STACK[props.stack ?? 'none'],
            props.glow === true ? PANEL_GLOW[toneNow] : '',
            interactive() ? `cursor-pointer transition duration-200 ease-[var(--ease-ui)] ${ PANEL_HOVER[toneNow] } active:scale-[0.995]` : '',
            props.class ?? ''
        ].filter(Boolean).join(' '); });

        return Show({
            get when() { return props.to !== undefined; },
            fallback: () => Show({
                get when() { return props.onClick !== undefined; },
                fallback: () => Show({
                    get when() { return props.section === true; },
                    fallback: () => h('div',
                        {
                            class: () => shell(),
                            'aria-label': () => props.label,
                            'aria-labelledby': () => props.labelledBy
                        },
                        () => props.children
                    ),
                    children: () => h('section',
                        {
                            class: () => shell(),
                            'aria-label': () => props.label,
                            'aria-labelledby': () => props.labelledBy
                        },
                        () => props.children
                    )
                }),
                children: () => h('button',
                    {
                        type: 'button',
                        class: () => [ shell(), 'w-full' ].join(' '),
                        'aria-label': () => props.label,
                        onClick: () => props.onClick?.()
                    },
                    () => props.children
                )
            }),
            children: () => Link({
                get to() { return props.to!; },
                get class() { return shell(); },
                get 'aria-label'() { return props.label; },
                children: () => props.children
            })
        });
    });
}
