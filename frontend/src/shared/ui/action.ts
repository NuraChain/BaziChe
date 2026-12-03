import { componentScope, type Child } from 'azerothjs';

import { button, div, span } from './tags.ts';

const LOOK = {
    primary: 'daisy-btn-primary text-white',
    ghost: 'daisy-btn-ghost'
} as const;

const SIZE = {
    md: '',
    lg: 'daisy-btn-lg'
} as const;

/**
 * daisyUI's button, for a screen in its theme: `primary` for the screen's one main action, `ghost`
 * for the quieter ones beside it.
 *
 * While `busy` it holds still: the words stay where they were, unseen, so the button keeps its width,
 * and daisyUI's spinner turns in their place. `aura` gives it daisyUI's silver light running round
 * its rim, for the one action a screen leads to.
 */
export default function Action(props: {
    look: keyof typeof LOOK;
    size?: keyof typeof SIZE;
    block?: boolean;
    submit?: boolean;
    busy?: boolean;
    disabled?: boolean;
    aura?: boolean;
    onClick?: () => void;
    children: Child;
})
{
    return componentScope(() =>
    {
        const busy = () => props.busy === true;
        const made = button({
            type: props.submit === true ? 'submit' : 'button',
            class: ['group/action daisy-btn relative', LOOK[props.look], SIZE[props.size ?? 'md'], props.block === true && 'daisy-btn-block'],
            disabled: () => busy() || props.disabled === true,
            'aria-busy': () => busy() ? 'true' : undefined,
            onClick: props.onClick === undefined ? undefined : () => props.onClick?.()
        },
        span('group-aria-busy/action:invisible', props.children),
        span({ class: 'daisy-loading daisy-loading-spinner absolute', hidden: () => !busy() }));

        return props.aura === true ? div('daisy-aura daisy-aura-silver block', made) : made;
    });
}
