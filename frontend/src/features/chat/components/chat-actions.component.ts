import { createMemo, h, For, componentScope } from 'azerothjs';

import type { GameId } from '../../../shared/data/games.ts';

import Icon from '../../../shared/icons/icon.component.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useChat } from '../stores/chat.store.ts';
import { useGroups } from '../../groups/stores/groups.store.ts';
import { useCatalogue } from '../../games/stores/catalogue.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import { gameNameOf, groupNameOf, titleOf } from './chat-title.ts';
import { conversationActions } from './conversation-actions.ts';

export default function ChatActions(props: OverlayProps & { conversationId: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const catalogue = useCatalogue();

        const gameName = (game: GameId) => locale.t(catalogue.byId(game).nameKey);
        const chat = useChat();
        const groups = useGroups();
        const people = usePeople();
        const listed = conversationActions();
        const conversation = createMemo(() => chat.conversation(props.conversationId) ?? null);
        const title = createMemo(() => { const conversationNow = conversation(); return conversationNow === null
            ? props.conversationId
            : locale.text(titleOf(conversationNow, chat.me(), people.byHandle, { group: groupNameOf(conversationNow, groups.byId), game: gameNameOf(conversationNow, gameName) })); });
        const actions = createMemo(() => listed(props.conversationId));

        return h('div', { class: 'flex flex-col gap-1 p-3' },
            h('header', { class: 'flex items-center gap-3 px-2 pb-2 pt-1' },
                h('span', { class: 'min-w-0 flex-1 truncate text-ui-md font-semibold text-text', dir: 'auto' },
                    () => title()
                ),
                IconButton({
                    icon: 'close',
                    get label() { return locale.t('common.close'); },
                    variant: 'ghost',
                    onClick: () => props.close()
                })
            ),
            h('ul', { class: 'flex flex-col gap-0.5' },
                For({
                    get each() { return actions(); },
                    key: (action) => action.id,
                    children: (action) => h('li', {},
                        h('button',
                            {
                                type: 'button',
                                class: 'flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-tile px-3 text-start text-ui-md text-text transition-colors hover:bg-raised/70',
                                onClick: () =>
                                {
                                    props.close();
                                    action().run();
                                }
                            },
                            Icon({ get name() { return action().icon; }, get size() { return 18; } }),
                            () => action().label
                        )
                    )
                })
            )
        );
    });
}
