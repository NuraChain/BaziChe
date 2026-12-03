import { componentScope, onMount, type Child } from 'azerothjs';

import Icon from '../icons/icon.component.ts';
import { button, dialog, div, h2, span } from './tags.ts';
import { ICON_BUTTON_SIZE } from './variants.ts';

let made = 0;

/**
 * A modal in the onboarding's look: its title, a square close button beside it, and one column for
 * what it asks, on the app's field surface over a dimmed page.
 *
 * It is the browser's `<dialog>`, opened modal as it mounts, so the browser keeps the keyboard inside
 * it, leaves the page behind it out of reach, and closes it on Escape. Every way out (Escape, the
 * button, a press on the dimmed page) asks `onClose`, and none of them does while `locked`, which is
 * while what it started has not finished.
 */
export default function Modal(props: {
    title: string;
    /** Where in the modal the reader is (the tab open), said after the title in a quieter tone. */
    aside?: string;
    closeLabel: string;
    onClose: () => void;
    locked?: boolean;
    children: Child;
})
{
    return componentScope(() =>
    {
        made += 1;
        const titleId = `modal-${ made }-title`;
        let box: HTMLDialogElement | null = null;
        const leave = () =>
        {
            if (props.locked !== true)
            {
                props.onClose();
            }
        };

        onMount(() =>
        {
            box?.showModal();
            // The dialog itself takes the focus as it opens, not its first control: on a phone a focused
            // field opens the keyboard over it, and a focused close button is ringed before anything is done.
            box?.focus();

            return () => box?.close();
        });

        // The box and the dimmed page share the dialog's one grid cell, the box on top, so a press
        // anywhere outside the box lands on the dimmed page.
        return dialog({
            class: [
                'fixed inset-0 m-0 hidden size-full max-h-none max-w-none place-items-center open:grid',
                'overflow-clip overscroll-contain border-0 bg-transparent p-0 text-text outline-none backdrop:bg-transparent'
            ],
            tabindex: '-1',
            ref: (element: HTMLDialogElement) => box = element,
            'aria-labelledby': titleId,
            onCancel: (event: Event) =>
            {
                event.preventDefault();
                leave();
            }
        },
        div({
            class: [
                'col-start-1 row-start-1 size-full bg-(--scrim)',
                'transition-opacity duration-(--duration-sheet) ease-reveal starting:opacity-0 motion-reduce:transition-none'
            ],
            'aria-hidden': 'true',
            onClick: leave
        }),
        div([
            'z-1 col-start-1 row-start-1 flex max-h-[calc(100dvh-5rem)] w-11/12 max-w-lg flex-col gap-6 overflow-y-auto overscroll-contain',
            'rounded-sheet border border-line bg-field p-6 shadow-3',
            'transition-[opacity,scale] duration-(--duration-sheet) ease-reveal starting:scale-95 starting:opacity-0 motion-reduce:transition-none'
        ],
            div('flex items-center justify-between gap-3',
                h2({ id: titleId, class: 'm-0 flex min-w-0 flex-wrap items-baseline gap-x-2 text-ui-lg font-semibold' },
                    span({}, () => props.title),
                    span({ class: 'text-ui-base font-normal text-muted', hidden: () => (props.aside ?? '') === '' }, () => props.aside ?? '')),
                button({
                    type: 'button',
                    // A step up from the box, the app's raised surface, and one more on hover: a tone, never a hole.
                    class: [
                        'grid shrink-0 cursor-pointer place-items-center rounded-control bg-raised text-text', ICON_BUTTON_SIZE.md,
                        'transition-colors duration-150 hover:bg-lifted disabled:cursor-not-allowed disabled:opacity-50'
                    ],
                    'aria-label': () => props.closeLabel,
                    disabled: () => props.locked === true,
                    onClick: leave
                },
                Icon({ name: 'close', size: 20 }))),
            props.children));
    });
}
