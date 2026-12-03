import { componentScope, type Child } from 'azerothjs';

import Icon from '../icons/icon.component.ts';
import type { IconName } from '../icons/registry.ts';
import Spinner from './spinner.ts';
import { a, button, div, img, input, span, svg, use } from './tags.ts';
import { BUTTON_VARIANT } from './variants.ts';

const LOOK = {
    // The app's own primary fill (base.css), so the main action reads the same here as on Home.
    primary: `${ BUTTON_VARIANT.primary } border-transparent`,
    // A second action: a tone above the card it sits on (the app's raised surface), one more on hover and press.
    ghost: 'border-transparent bg-raised text-text hover:bg-lifted active:bg-lifted'
};

const SIZE = {
    md: 'h-10 px-4 text-ui-base coarse:h-11',
    lg: 'h-12 px-6 text-ui-lg'
} as const;

/**
 * A screen's button: `primary` for the screen's one main action, `ghost` for the quieter ones beside it.
 *
 * While `busy` it holds still: the words stay where they were, unseen, so the button keeps its width,
 * and a spinner turns in their place. `aura` gives it a silver light running round its rim
 * (`aura-silver` in base.css), for the one action a screen leads to. `icon` leads its words.
 *
 * Given `pick`, it chooses a file: a press opens the device's picker for the types `accept` names,
 * and the file chosen goes to `onFile`. The picker's own input is out of sight and out of the tab
 * order, so the button is the one control.
 *
 * Given `href`, it is a link drawn as the button, and opens in a new tab: somewhere to go, such as a
 * download, rather than something to do.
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
    /** A small picture leading the words in place of `icon` while it has one: an app's own logo. */
    picture?: string;
    /** A mark from `public/brand-marks.svg` leading the words in place of `icon`: a store or system a link leads to. */
    mark?: string;
    pick?: { accept: string; onFile: (file: File) => void };
    onClick?: () => void;
    href?: string;
    children: Child;
})
{
    return componentScope(() =>
    {
        const busy = () => props.busy === true;
        const pick = props.pick;
        let chooser: HTMLInputElement | null = null;
        const look = [
            'group/action relative inline-flex shrink-0 cursor-pointer touch-manipulation select-none items-center justify-center',
            'rounded-control border font-semibold',
            'transition-[color,background-color,box-shadow,scale] duration-150 ease-ui active:scale-[0.985]',
            // A busy button is disabled too, but it is working, not refused, so it keeps its colour.
            'disabled:cursor-not-allowed disabled:opacity-50 aria-busy:cursor-wait aria-busy:opacity-100',
            LOOK[props.look],
            SIZE[props.size ?? 'md'],
            props.block === true && 'w-full'
        ];
        const inside = [
            span('group-aria-busy/action:invisible inline-flex min-w-0 items-center gap-2',
                () => (props.picture ?? '') !== ''
                    ? img({ src: props.picture, alt: '', width: 20, height: 20, class: 'size-5 shrink-0 rounded-sm object-contain', draggable: 'false' })
                    : props.mark !== undefined
                        ? svg({ viewBox: '0 0 24 24', width: '20', height: '20', fill: 'currentColor', class: 'shrink-0', 'aria-hidden': 'true' },
                            use({ href: `/brand-marks.svg#${ props.mark }` }))
                        : props.icon === undefined ? null : Icon({ name: props.icon, size: 20 }),
                props.children),
            span({ class: 'absolute inset-0 grid place-items-center', hidden: () => !busy() }, Spinner({ size: 20 }))
        ];
        const made = props.href !== undefined
            ? a({ class: look, href: props.href, target: '_blank', rel: 'noopener noreferrer' }, ...inside)
            : button({
                type: props.submit === true ? 'submit' : 'button',
                class: look,
                disabled: () => busy() || props.disabled === true,
                'aria-busy': () => busy() ? 'true' : undefined,
                onClick: pick !== undefined ? () => chooser?.click() : props.onClick === undefined ? undefined : () => props.onClick?.()
            },
            ...inside);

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

        return props.aura === true ? div('aura-silver', chosen) : chosen;
    });
}
