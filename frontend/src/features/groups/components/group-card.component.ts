import { Link, createMemo, h, Show, componentScope } from 'azerothjs';

import type { GroupSummary } from '../../../shared/api/api.ts';
import type { GameId } from '../../../shared/data/games.ts';
import type { Person } from '../../../shared/data/person.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useCatalogue } from '../../games/stores/catalogue.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePresence } from '../../social/stores/presence.store.ts';
import AvatarGroup from '../../../shared/ui/avatar-group.component.ts';
import GroupCrest from './group-crest.component.ts';
import { PANEL_HOVER, PANEL_TONE } from '../../../shared/ui/variants.ts';

export default function GroupCard(props: { group: GroupSummary; class?: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const presence = usePresence();
        const catalogue = useCatalogue();
        const people = usePeople();
        const faces = createMemo(() => props.group.faces
            .map((id) => people.byHandle(id))
            .filter((person): person is Person => person !== null));
        /** Counted among the faces alone, so said only for a group they are the whole of: of a larger one it would be a guess. */
        const online = createMemo(() => props.group.faces.length < props.group.memberCount ? 0 : props.group.faces.filter((id) => presence.isOnline(id)).length);
        const lively = createMemo(() => online() > 0);

        return Link({
            get to() { return `/app/groups/${ props.group.id }`; },
            get class()
            {
                return [ `flex min-w-0 items-center gap-2.5 rounded-panel p-2.5 transition duration-200 ${ PANEL_TONE.field } ${ PANEL_HOVER.field }`, props.class ?? '' ].filter(Boolean).join(' ');
            },
            prefetch: 'hover',
            children: () => [
                GroupCrest({
                    get crest() { return props.group.crest; },
                    get hue() { return props.group.hue; },
                    get photo() { return props.group.photo; },
                    size: 'md'
                }),
                h('span', { class: 'flex min-w-0 flex-1 flex-col gap-0.5' },
                    h('span', { class: 'truncate text-ui-md font-semibold text-text', dir: 'auto' },
                        () => props.group.name
                    ),
                    h('span', { 'data-facts': true, class: 'flex min-w-0 items-center gap-1.5 text-ui-xs text-muted' },
                        h('span', { class: 'shrink-0' }, () => locale.plural('chat.members', props.group.memberCount)),
                        Show({
                            get when() { return lively(); },
                            children: () => h('span', { class: 'flex shrink-0 items-center gap-1.5 text-live' },
                                h('span', { class: 'h-1 w-1 shrink-0 rounded-full bg-faint', 'aria-hidden': 'true' }),
                                () => locale.plural('chat.online', online())
                            )
                        }),
                        Show({
                            get when() { return props.group.game; },
                            children: (game) => h('span', { class: 'flex min-w-0 items-center gap-1.5' },
                                h('span', { class: 'h-1 w-1 shrink-0 rounded-full bg-faint', 'aria-hidden': 'true' }),
                                h('span', { class: 'truncate' },
                                    () => locale.t(catalogue.byId(game() as GameId).nameKey)
                                )
                            )
                        })
                    )
                ),
                AvatarGroup({
                    get people() { return faces(); },
                    get total() { return props.group.memberCount; },
                    size: 'xs',
                    get max() { return 3; },
                    class: 'hidden shrink-0 @xs:flex'
                })
            ]
        });
    });
}
