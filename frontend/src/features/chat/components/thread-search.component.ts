import { onMount, h, componentScope } from 'azerothjs';

import IconButton from '../../../shared/ui/icon-button.component.ts';
import SearchInput from '../../../shared/ui/search-input.component.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

/**
 * The thread's own search: a field, how many lines were found and which is shown, and the way to
 * the older and newer ones. Enter and the up arrow go older, Shift+Enter and the down arrow newer;
 * Escape clears the words, then closes.
 */
export default function ThreadSearch(props: {
    value: string;

    /** "2 of 7", "No results", or nothing while nothing is typed. */
    said: string;
    older: boolean;
    newer: boolean;
    onInput: (value: string) => void;
    onOlder: () => void;
    onNewer: () => void;
    onClose: () => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();

        let root: HTMLElement | null = null;

        const field = () => root?.querySelector<HTMLInputElement>('input') ?? null;
        onMount(() => {
            field()?.focus();
        });
        /** A button that has just reached its end is disabled under the keyboard, which would drop it: it goes back to the field. */
        const pressed = (move: () => void, more: () => boolean) =>
        {
            move();

            if (!more())
            {
                field()?.focus();
            }
        };

        const keys = (event: KeyboardEvent) =>
        {
            if (event.key === 'Enter' || event.key === 'ArrowUp' || event.key === 'ArrowDown')
            {
                event.preventDefault();

                if (event.key === 'ArrowDown' || (event.key === 'Enter' && event.shiftKey))
                {
                    props.onNewer();
                    return;
                }

                props.onOlder();
                return;
            }

            if (event.key === 'Escape')
            {
                event.preventDefault();
                props.onClose();
            }
        };

        return h('div',
            {
                class: 'flex min-w-0 flex-1 items-center gap-1',
                'data-thread-search': true,
                ref: (element: HTMLDivElement) => root = element,
                onKeydown: keys
            },
            SearchInput({
                get value() { return props.value; },
                get onInput() { return props.onInput; },
                get placeholder() { return locale.t('chat.search.label'); },
                get label() { return locale.t('chat.search.label'); },
                class: 'min-w-0 flex-1'
            }),
            h('span',
                {
                    class: 'shrink-0 px-1 text-ui-xs text-muted',
                    role: 'status',
                    'aria-live': 'polite',
                    'data-found-count': true
                },
                () => props.said
            ),
            IconButton({
                icon: 'chevron-up',
                get label() { return locale.t('chat.search.older'); },
                variant: 'ghost',
                get disabled() { return !props.older; },
                onClick: () => pressed(props.onOlder, () => props.older)
            }),
            IconButton({
                icon: 'chevron-down',
                get label() { return locale.t('chat.search.newer'); },
                variant: 'ghost',
                get disabled() { return !props.newer; },
                onClick: () => pressed(props.onNewer, () => props.newer)
            }),
            IconButton({
                icon: 'close',
                get label() { return locale.t('chat.search.close'); },
                variant: 'ghost',
                get onClick() { return props.onClose; }
            })
        );
    });
}
