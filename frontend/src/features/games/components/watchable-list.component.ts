import { createResource, createMemo, createEffect, Show, h, For, componentScope } from 'azerothjs';

import Button from '../../../shared/ui/button.component.ts';
import SectionHeading from '../../../shared/ui/section-heading.component.ts';
import AvatarGroup from '../../../shared/ui/avatar-group.component.ts';
import { playerName } from '../lib/player-name.ts';
import { client } from '../../../shared/api/api.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import type { GameId } from '../../../shared/data/games.ts';

/**
 * Games being played right now, so there is somewhere to watch FROM.
 *
 * A watch route nobody can find is a watch route nobody uses, and the only other way to reach one
 * was to already have the table's link - which means being invited to it, which means not needing
 * to watch. The list is public tables only and it is the server that says so: a table somebody
 * opened for their friends is not a thing a stranger gets to look at, and a block hides it in both
 * directions like every other read.
 *
 * It says nothing about the DELAY, deliberately - that belongs on the board, where somebody is
 * actually looking at a position. Here it would be a warning about a thing they have not done yet.
 */
export default function WatchableList(props: { game: GameId })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const people = usePeople();

        const tables = createResource(
            () => props.game,
            (game) => client.tables.watchable({ query: { game } }),
            { name: 'tables.watchable' }
        );
        const rows = createMemo(() => tables.data()?.tables ?? []);
        createEffect(() => {
            const handles = rows().flatMap((row) => row.players);

            if (handles.length > 0)
            {
                void people.want(handles);
            }
        });

        return Show({
            get when() { return rows().length > 0; },
            children: () => h('section', { 'aria-labelledby': 'game-watch' },
                SectionHeading({
                    id: 'game-watch',
                    get title() { return locale.t('watch.live'); },
                    get more() { return locale.t('watch.page.more'); },
                    get to() { return `/app/watch?game=${ props.game }`; }
                }),
                h('ul', { class: 'flex flex-col gap-2' },
                    For({
                        get each() { return rows(); },
                        key: (row) => row.id,
                        children: (row) => h('li',
                            { class: 'flex items-center gap-3 rounded-tile border border-line bg-field px-3 py-2.5' },
                            AvatarGroup({
                                get people()
                                {
                                    return row().players.map((handle) => people.byHandle(handle)).filter((one) => one !== null);
                                },
                                size: 'xs',
                                get max() { return 4; }
                            }),
                            h('span', { class: 'min-w-0 flex-1 truncate text-ui-sm text-text' },
                                () => row().players.map((handle) => playerName(locale.text(people.byHandle(handle)?.displayName ?? handle), row().aiPlayers?.includes(handle), locale))
                                        .join(
                                    locale.t('list.separator')
                                )
                            ),
                            Button({
                                variant: 'outline',
                                size: 'sm',
                                leading: 'activity',
                                get to() { return `/app/play/${ row().id }`; },
                                children: () => locale.t('watch.join')
                            })
                        )
                    })
                )
            )
        });
    });
}
