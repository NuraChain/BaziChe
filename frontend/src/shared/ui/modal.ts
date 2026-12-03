import { componentScope, onMount, type Child } from 'azerothjs';

import Icon from '../icons/icon.component.ts';
import { button, dialog, div, form, h2 } from './tags.ts';

let made = 0;

/**
 * daisyUI's modal in the `night` theme, the onboarding's own: its title, a square close button beside it,
 * and one column for what it asks, on the theme's raised surface over a dimmed page.
 *
 * It is the browser's `<dialog>`, opened modal as it mounts, so the browser keeps the keyboard inside
 * it, leaves the page behind it out of reach, and closes it on Escape. Every way out (Escape, the
 * button, a press on the dimmed page) asks `onClose`, and none of them does while `locked`, which is
 * while what it started has not finished.
 */
export default function Modal(props: {
    title: string;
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

        return dialog({
            'data-theme': 'night',
            class: [
                'daisy-modal text-base-content outline-none',
                '[&_:focus-visible:not(input)]:outline-2! [&_:focus-visible:not(input)]:outline-offset-2! [&_:focus-visible:not(input)]:outline-primary!',
                '[&_.daisy-input:focus-within]:outline-primary! [&_.daisy-input:focus-within]:border-base-content/20!'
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
        div('daisy-modal-box flex flex-col gap-6 border border-base-content/10 bg-base-200 shadow-xl',
            div('flex items-center justify-between gap-3',
                h2({ id: titleId, class: 'm-0 text-ui-xl font-semibold' }, () => props.title),
                button({
                    type: 'button',
                    class: 'daisy-btn daisy-btn-square daisy-btn-soft shrink-0',
                    'aria-label': () => props.closeLabel,
                    disabled: () => props.locked === true,
                    onClick: leave
                },
                Icon({ name: 'close', size: 20 }))),
            props.children),
        // The dimmed page behind the box: pressing it closes the modal, as daisyUI's backdrop does.
        form({ method: 'dialog', class: 'daisy-modal-backdrop' },
            button({ type: 'button', tabindex: '-1', 'aria-hidden': 'true', onClick: leave })));
    });
}
