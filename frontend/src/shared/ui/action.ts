import { componentScope, type Child } from 'azerothjs';

import Icon from '../icons/icon.component.ts';
import type { IconName } from '../icons/registry.ts';
import { button, div, input, span } from './tags.ts';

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
 * its rim, for the one action a screen leads to. `icon` leads its words.
 *
 * Given `pick`, it chooses a file: a press opens the device's picker for the types `accept` names,
 * and the file chosen goes to `onFile`. The picker's own input is out of sight and out of the tab
 * order, so the button is the one control.
 */
export default function Action(props: {
    look: keyof typeof LOOK;
    size?: keyof typeof SIZE;
    block?: boolean;
    submit?: boolean;
    busy?: boolean;
    disabled?: boolean;
    aura?: boolean;
    icon?: IconName;
    pick?: { accept: string; onFile: (file: File) => void };
    onClick?: () => void;
    children: Child;
})
{
    return componentScope(() =>
    {
        const busy = () => props.busy === true;
        const pick = props.pick;
        let chooser: HTMLInputElement | null = null;
        const made = button({
            type: props.submit === true ? 'submit' : 'button',
            class: ['group/action daisy-btn relative', LOOK[props.look], SIZE[props.size ?? 'md'], props.block === true && 'daisy-btn-block'],
            disabled: () => busy() || props.disabled === true,
            'aria-busy': () => busy() ? 'true' : undefined,
            onClick: pick !== undefined ? () => chooser?.click() : props.onClick === undefined ? undefined : () => props.onClick?.()
        },
        span('group-aria-busy/action:invisible inline-flex items-center gap-2',
            props.icon === undefined ? null : Icon({ name: props.icon, size: 20 }),
            props.children),
        span({ class: 'daisy-loading daisy-loading-spinner absolute', hidden: () => !busy() }));

        const chosen = pick === undefined ? made : [
            input({
                type: 'file',
                accept: pick.accept,
                class: 'sr-only',
                tabindex: '-1',
                'aria-hidden': 'true',
                ref: (element: HTMLInputElement) => chooser = element,
                onChange: (event: Event) =>
                {
                    const field = event.currentTarget as HTMLInputElement;
                    const file = field.files?.[0];

                    field.value = '';

                    if (file !== undefined)
                    {
                        pick.onFile(file);
                    }
                }
            }),
            made
        ];

        return props.aura === true ? div('daisy-aura daisy-aura-silver block', chosen) : chosen;
    });
}
