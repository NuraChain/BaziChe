import { createMemo, componentScope } from 'azerothjs';

import type { Message } from '../../data/chat.ts';
import { QUICK_REACTIONS } from '../../data/emoji.ts';
import { useEmojiPop } from '../../stores/emoji-pop.store.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import { messageActions, type LineHandlers, type MenuPoint } from './actions.ts';
import ContextMenu from './context-menu.component.ts';

/** A line's menu at the pointer: its reactions, then what its sheet offers, in the same order. */
export default function MessageMenu(props: {
    at: MenuPoint;
    anchor: HTMLElement;
    handlers: LineHandlers;
    message: Message;
    me: string;
    onReact: (emoji: string) => void;
    onClose: () => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const pop = useEmojiPop();
        const items = createMemo(() => messageActions(locale.t, props.message, props.me, props.handlers));
        const reactions = {
            emoji: QUICK_REACTIONS,
            mine: (emoji: string) => (props.message.reactions ?? []).some((one) => one.from === props.me && one.emoji === emoji),
            pick: (emoji: string) => props.onReact(emoji),
            more: () => pop.toggle({
                anchor: props.anchor,
                pick: (emoji) => props.onReact(emoji),
                side: 'top',
                align: props.message.from === props.me ? 'end' : 'start',
                keep: false
            })
        };

        return ContextMenu({
            get at() { return props.at; },
            get label() { return locale.t('chat.messageActions'); },
            get items() { return items(); },
            get reactions() { return reactions; },
            get onClose() { return props.onClose; }
        });
    });
}
