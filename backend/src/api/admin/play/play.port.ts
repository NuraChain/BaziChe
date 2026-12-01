import type { AdminPort } from '../admin.types.ts';
import type { AdminKit } from '../admin.port.ts';

/** The admin port's part for the games switched on or off, matches being played, tables waiting, and voiding or closing them. */
export function createAdminPlayPort({ ableTo, table, live, match, plays, stuckNow, playNow, afterVoid }: AdminKit): Pick<AdminPort, 'play' | 'switchGame' | 'liveMatches' | 'waitingTables' | 'voidMatch' | 'closeTable'>
{
    return {
        async play(me)
        {
            return await ableTo(me, 'play') === null ? null : await playNow();
        },
        async switchGame(me, game, input)
        {
            const actor = await ableTo(me, 'play');
            const changed = actor === null ? null : await plays.switchGame(actor, game, input.on, input.reason);

            if (changed === null)
            {
                return null;
            }

            if (changed)
            {
                live?.catalogueChanged();
            }

            return await playNow();
        },
        async liveMatches(me, query)
        {
            return await ableTo(me, 'play') === null
                ? null
                : await plays.matches(query.list ?? 'all', query.game ?? null, query.cursor ?? null, await stuckNow());
        },
        async waitingTables(me, query)
        {
            return await ableTo(me, 'play') === null ? null : await plays.tables(query.game ?? null, query.cursor ?? null);
        },
        async voidMatch(me, id, input)
        {
            const actor = await ableTo(me, 'play');
            const ended = actor === null ? null : await plays.voidMatch(actor, id, input.reason, match.voidIn);

            if (ended === null)
            {
                return null;
            }

            await afterVoid(id, ended);

            return await playNow();
        },
        async closeTable(me, id, input)
        {
            const actor = await ableTo(me, 'play');
            const closed = actor === null ? null : await plays.closeTable(actor, id, input.reason, table.shutIn);

            if (closed === null)
            {
                return null;
            }

            if (closed.conversationId !== null)
            {
                live?.chatChanged(closed.conversationId);
            }
            live?.tableChanged(id, await table.peopleAt(id));

            return await playNow();
        }
    };
}
