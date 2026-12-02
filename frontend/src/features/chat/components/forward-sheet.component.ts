import { createSignal, createMemo, h, Show, For, componentScope } from 'azerothjs';

import { mayIn } from '../../../../../backend/src/contract.ts';
import type { Conversation, Message } from '../data/chat.ts';
import type { GameId } from '../../../shared/data/games.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { useCatalogue } from '../../games/stores/catalogue.store.ts';
import { useChat } from '../stores/chat.store.ts';
import { useGroups } from '../../groups/stores/groups.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import GroupCrest from '../../groups/components/group-crest.component.ts';
import { gistOf } from './gist.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import SearchInput from '../../../shared/ui/search-input.component.ts';
import Spinner from '../../../shared/ui/spinner.component.ts';
import { gameNameOf, groupNameOf, othersOf, sealSentenceOf, titleOf } from './chat-title.ts';

export default function ForwardSheet(props: OverlayProps & { message: Message })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const chat = useChat();
        const people = usePeople();
        const groups = useGroups();
        const catalogue = useCatalogue();
        const toasts = useToasts();
        const [query, setQuery] = createSignal('');
        const [sending, setSending] = createSignal('');
        const gameName = (game: GameId) => locale.t(catalogue.byId(game).nameKey);

        const titleFor = (conversation: Conversation) => locale.text(titleOf(conversation, chat.me(), people.byHandle, {
            group: groupNameOf(conversation, groups.byId),
            game: gameNameOf(conversation, gameName)
        }));

        /** A voice message or a file goes where the members may send media; anything else where they may write. */
        const act = props.message.kind === 'voice' || props.message.kind === 'file' ? 'media' : 'send';

        /** A room the line can go to: no table kept quiet, and no group that keeps the reader to reading what this is. */
        const takes = (conversation: Conversation) =>
        {
            const group = conversation.groupId === null ? undefined : groups.byId(conversation.groupId);

            if (conversation.quiet)
            {
                return false;
            }
            if (group?.role === undefined)
            {
                return true;
            }

            const muted = group.muted !== undefined && (group.muted.until === undefined || Date.parse(group.muted.until) > runtime().clock.now());

            return mayIn({ role: group.role, rights: group.rights ?? [], muted }, group.switches, act);
        };
        const rooms = createMemo(() => chat.conversations()
            .filter(takes)
            .map((conversation) => ({ conversation, title: titleFor(conversation) }))
            .filter((room) => { const queryNow = query(); return queryNow.trim() === '' || room.title.toLowerCase().includes(queryNow.trim().toLowerCase()); }));
        const send = async (conversation: Conversation, title: string) =>
        {
            if (sending() !== '')
            {
                return;
            }

            setSending.set(conversation.id);

            try
            {
                await chat.forward(props.message, conversation.id);
                toasts.show({ kind: 'success', text: locale.t('chat.forwardedTo', { name: title }), dedupe: 'chat-forward' });
                props.close();
            }
            catch (error)
            {
                toasts.show({ kind: 'error', text: sealSentenceOf(error, locale.t), dedupe: 'chat-forward' });
            }
            finally
            {
                setSending.set('');
            }
        };

        return h('div', { class: 'flex max-h-[80dvh] flex-col gap-3 p-3' },
            h('header', { class: 'flex items-start gap-3 px-2 pt-1' },
                h('span', { class: 'flex min-w-0 flex-1 flex-col gap-0.5' },
                    h('span', { class: 'text-ui-md font-semibold text-text' }, () => locale.t('chat.forwardTitle')),
                    h('span', { class: 'line-clamp-2 text-ui-sm text-muted', dir: 'auto' },
                        () => gistOf(props.message, locale)
                    )
                ),
                IconButton({
                    icon: 'close',
                    get label() { return locale.t('common.close'); },
                    variant: 'ghost',
                    onClick: () => props.close()
                })
            ),
            SearchInput({
                get value() { return query(); },
                onInput: (value) => setQuery.set(value),
                get placeholder() { return locale.t('chat.forwardSearch'); },
                get label() { return locale.t('chat.forwardSearch'); }
            }),
            Show({
                get when() { return rooms().length > 0; },
                fallback: () => h('p', { class: 'px-2 py-6 text-center text-ui-sm text-muted' },
                    () => locale.t('chat.forwardNone')
                ),
                children: () => h('ul', { class: '-mx-1 flex min-h-0 flex-col gap-0.5 overflow-y-auto px-1' },
                    For({
                        get each() { return rooms(); },
                        key: (room) => room.conversation.id,
                        children: (room) => h('li', {},
                            h('button',
                                {
                                    type: 'button',
                                    class: 'flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-tile px-2 py-2 text-start transition-colors hover:bg-raised/70 disabled:cursor-wait disabled:opacity-60',
                                    disabled: () => sending() !== '',
                                    onClick: () =>
                                    {
                                        const roomNow = room();
                                        return void send(roomNow.conversation, roomNow.title);
                                    }
                                },
                                () =>
                                {
                                    const roomNow = room();
                                    return roomNow.conversation.groupId !== null && groups.byId(roomNow.conversation.groupId) !== undefined
                                        ? GroupCrest({
                                            get crest() { return groups.byId(room().conversation.groupId!)!.crest; },
                                            get hue() { return groups.byId(room().conversation.groupId!)!.hue; },
                                            get photo() { return groups.byId(room().conversation.groupId!)!.photo; },
                                            size: 'sm'
                                        })
                                        : othersOf(roomNow.conversation, chat.me(), people.byHandle).length === 1
                                            ? Avatar({
                                                get person()
                                                {
                                                    return othersOf(room().conversation, chat.me(), people.byHandle)[0];
                                                },
                                                size: 'md'
                                            })
                                            : h('span',
                                                {
                                                    class: 'flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-line bg-raised text-muted',
                                                    'aria-hidden': 'true'
                                                },
                                                Icon({
                                                    get name()
                                                    {
                                                        return room().conversation.kind === 'game' ? 'seat' : 'people';
                                                    },
                                                    get size() { return 18; }
                                                })
                                            );
                                },
                                h('span',
                                    { class: 'min-w-0 flex-1 truncate text-ui-md font-semibold text-text', dir: 'auto' },
                                    () => room().title
                                ),
                                Show({
                                    get when() { return sending() === room().conversation.id; },
                                    fallback: () => Icon({
                                        name: 'forward',
                                        get size() { return 16; },
                                        class: 'icon-flip shrink-0 text-faint'
                                    }),
                                    children: () => Spinner({ get size() { return 16; }, class: 'shrink-0 text-accent' })
                                })
                            )
                        )
                    })
                )
            })
        );
    });
}
