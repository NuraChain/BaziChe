import { createSignal, createMemo, h, Show, For, componentScope } from 'azerothjs';

import type { Message } from '../data/chat.ts';
import { QUICK_REACTIONS } from '../data/emoji.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import { flips, messageActions, type LineHandlers } from './actions.ts';
import { gistOf } from './gist.ts';
import LazyEmojiPicker from './lazy-emoji-picker.component.ts';

export default function MessageActions(props: OverlayProps & LineHandlers & {
    message: Message;
    me: string;
    pick?: boolean;
    onReact: (emoji: string) => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const [picking, setPicking] = createSignal(props.pick === true);
        const preview = createMemo(() => gistOf(props.message, locale));
        const react = (emoji: string) =>
        {
            props.close();
            props.onReact(emoji);
        };
        const actions = createMemo(() => messageActions(locale.t, props.message, props.me, props));

        return h('div', { class: 'flex flex-col gap-2 p-3' },
            h('header', { class: 'flex items-start gap-3 px-2 pt-1' },
                h('p', { class: 'line-clamp-2 min-w-0 flex-1 text-ui-sm text-muted', dir: 'auto' }, () => preview()),
                IconButton({
                    icon: 'close',
                    get label() { return locale.t('common.close'); },
                    variant: 'ghost',
                    onClick: () => props.close()
                })
            ),
            Show({
                get when() { return !picking(); },
                fallback: () => LazyEmojiPicker({ get onPick() { return react; } }),
                children: () => h('ul',
                    {
                        class: 'flex items-center justify-between gap-1 rounded-panel border border-line bg-sunk p-1.5',
                        'aria-label': () => locale.t('chat.react')
                    },
                    For({
                        get each() { return [...QUICK_REACTIONS]; },
                        key: (emoji) => emoji,
                        children: (emoji) => h('li', { class: 'flex-1' },
                            h('button',
                                {
                                    type: 'button',
                                    class: () => [
                                    'flex h-11 w-full cursor-pointer items-center justify-center rounded-tile text-ui-2xl transition-transform hover:scale-110 hover:bg-raised motion-reduce:transition-none motion-reduce:hover:scale-100',
                                    (props.message.reactions ?? []).some((one) => one.from === props.me && one.emoji === emoji()) ? 'bg-accent/20' : ''
                                ].filter(Boolean).join(' '),
                                    'aria-label': () => locale.t('chat.reactWith', { emoji: emoji() }),
                                    onClick: () => react(emoji())
                                },
                                () => emoji()
                            )
                        )
                    }),
                    h('li', { class: 'flex-1' },
                        IconButton({
                            icon: 'react',
                            get label() { return locale.t('chat.moreReactions'); },
                            variant: 'ghost',
                            class: 'h-11! w-full!',
                            onClick: () => setPicking.set(true)
                        })
                    )
                )
            }),
            h('ul', { class: 'flex flex-col gap-0.5' },
                For({
                    get each() { return actions(); },
                    key: (action) => action.id,
                    children: (action) => h('li', {},
                        h('button',
                            {
                                type: 'button',
                                class: () => [
                                    'flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-tile px-3 text-start text-ui-md transition-colors hover:bg-raised/70',
                                    action().danger === true ? 'text-danger' : 'text-text'
                                ].join(' '),
                                onClick: () =>
                                {
                                    props.close();
                                    action().run();
                                }
                            },
                            Icon({
                                get name() { return action().icon; },
                                get size() { return 18; },
                                get class() { return flips(action().icon) ? 'icon-flip' : undefined; }
                            }),
                            () => action().label
                        )
                    )
                })
            )
        );
    });
}
