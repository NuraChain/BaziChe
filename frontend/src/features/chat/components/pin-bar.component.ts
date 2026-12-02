import { createMemo, h, For, Show, componentScope } from 'azerothjs';

import type { Message } from '../data/chat.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { gistOf } from './gist.ts';
import { LOCKED } from './locked.ts';

/** How many marks say where the pin shown stands among them; past that the marks follow it along. */
const MARKS = 4;

/**
 * A room's pinned line under its head: the newest first, a press taking the thread to it and the bar
 * on to the one pinned before it, and the way to unpin it for whoever may.
 */
export default function PinBar(props: {
    message: Message;

    /** Which pin is shown, the newest being 0, and how many there are. */
    at: number;
    count: number;
    onGo: () => void;
    onUnpin?: () => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const gist = createMemo(() => props.message.locked === undefined ? gistOf(props.message, locale) : locale.t(LOCKED[props.message.locked]));
        const heading = createMemo(() => props.count > 1 ? locale.t('chat.pins.of', { at: props.at + 1, count: props.count }) : locale.t('chat.pins.one'));
        const first = createMemo(() => props.count <= MARKS ? 0 : Math.min(Math.max(props.at - 1, 0), props.count - MARKS));
        const marks = createMemo(() => Array.from({ length: Math.min(props.count, MARKS) }, (_, index) => first() + index));
        const unpinnable = createMemo(() => props.onUnpin !== undefined);

        return h('div',
            {
                class: 'pointer-events-auto flex items-center gap-1 rounded-[1.375rem] border border-line/70 bg-void/35 p-1 shadow-[var(--shadow-2)] backdrop-blur-xl backdrop-saturate-150',
                'data-pin-bar': true
            },
            h('button',
                {
                    type: 'button',
                    class: 'flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-[1.125rem] px-2.5 py-1 text-start hover:bg-raised/60',
                    onClick: () => props.onGo()
                },
                h('span', { class: 'flex h-8 w-0.75 shrink-0 flex-col gap-0.5', 'aria-hidden': 'true' },
                    For({
                        get each() { return marks(); },
                        key: (mark) => mark,
                        children: (mark) => h('span',
                            {
                                class: () => [
                                    'min-h-0 flex-1 rounded-full',
                                    mark() === props.at ? 'bg-accent' : 'bg-line-strong'
                                ].join(' '),
                                'data-pin-mark': () => mark() === props.at ? 'shown' : 'other'
                            }
                        )
                    })
                ),
                h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                    h('span', { class: 'text-ui-xs font-semibold text-accent', 'data-pin-heading': true },
                        () => heading()
                    ),
                    h('span', { class: 'truncate text-ui-sm text-text', dir: 'auto', 'data-pin-gist': true },
                        () => gist()
                    )
                )
            ),
            Show({
                get when() { return unpinnable(); },
                children: () => IconButton({
                    icon: 'pin-off',
                    get label() { return locale.t('chat.unpin'); },
                    variant: 'ghost',
                    onClick: () => props.onUnpin?.()
                })
            })
        );
    });
}
