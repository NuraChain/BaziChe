import { createMemo, Show, h, componentScope } from 'azerothjs';

import type { Conversation } from '../data/chat.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { useGroups } from '../../groups/stores/groups.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { usePresence } from '../../social/stores/presence.store.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import AvatarGroup from '../../../shared/ui/avatar-group.component.ts';
import GroupCrest from '../../groups/components/group-crest.component.ts';
import { othersOf } from './chat-title.ts';

export default function ChatFace(props: { conversation: Conversation; me: string })
{
    return componentScope(() =>
    {
        const presence = usePresence();
        const groups = useGroups();
        const people = usePeople();
        const others = createMemo(() => othersOf(props.conversation, props.me, people.byHandle));
        const group = createMemo(() => props.conversation.groupId === null ? undefined : groups.byId(props.conversation.groupId));
        const tabled = createMemo(() => props.conversation.kind === 'game');

        return Show({
            get when() { return group(); },
            fallback: () => Show({
                get when()
                {
                    const othersNow = others();
                    return othersNow.length === 1 ? othersNow[0] : null;
                },
                fallback: () => Show({
                    get when() { return tabled(); },
                    fallback: () => AvatarGroup({
                        get people() { return others(); },
                        size: 'sm',
                        get max() { return 2; },
                        class: 'w-10 shrink-0'
                    }),
                    children: () => h('span',
                        {
                            class: 'flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-line bg-raised text-muted',
                            'aria-hidden': 'true'
                        },
                        Icon({ name: 'seat', get size() { return 18; } })
                    )
                }),
                children: (peer) => Avatar({
                    get person() { return peer(); },
                    size: 'md',
                    get presence() { return presence.dot(peer().id); }
                })
            }),
            children: (crew) => GroupCrest({
                get crest() { return crew().crest; },
                get hue() { return crew().hue; },
                get photo() { return crew().photo; },
                size: 'sm'
            })
        });
    });
}
