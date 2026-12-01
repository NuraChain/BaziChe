import type { AdminPort } from '../admin.types.ts';
import type { AdminKit } from '../admin.port.ts';

/** The admin port's part for the system players and their settings. */
export function createAdminSystemPort({ ableTo, systemAdmin }: AdminKit): Pick<AdminPort, 'system' | 'systemPlayers' | 'switchSystem' | 'setSystemGames' | 'setSystemSettings' | 'retireSystemPlayer'>
{
    return {
        async system(me)
        {
            return await ableTo(me, 'system') === null ? null : await systemAdmin.view();
        },
        async systemPlayers(me, query)
        {
            return await ableTo(me, 'system') === null ? null : await systemAdmin.players(query.cursor);
        },
        async switchSystem(me, input)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null ? null : await systemAdmin.switchTo(actor, input.on, input.reason);
        },
        async setSystemGames(me, input)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null ? null : await systemAdmin.setGames(actor, input.games, input.reason);
        },
        async setSystemSettings(me, input)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null ? null : await systemAdmin.setSettings(actor, input, input.reason);
        },
        async retireSystemPlayer(me, handle, input)
        {
            const actor = await ableTo(me, 'system');

            return actor === null ? null : await systemAdmin.retire(actor, handle, input.reason);
        }
    };
}
