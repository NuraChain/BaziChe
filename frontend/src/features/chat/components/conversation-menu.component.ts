import { createMemo, componentScope } from 'azerothjs';

import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { MenuPoint } from './actions.ts';
import ContextMenu from './context-menu.component.ts';
import { conversationActions } from './conversation-actions.ts';

/** A conversation's menu at the pointer: what its held row's sheet offers. */
export default function ConversationMenu(props: { conversationId: string; at: MenuPoint; onClose: () => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const listed = conversationActions();
        const items = createMemo(() => listed(props.conversationId));

        return ContextMenu({
            get at() { return props.at; },
            get label() { return locale.t('chats.actions'); },
            get items() { return items(); },
            get onClose() { return props.onClose; }
        });
    });
}
