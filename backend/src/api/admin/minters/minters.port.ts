import type { AdminPort } from '../admin.types.ts';
import type { AdminKit } from '../admin.port.ts';

/** The admin port's part for the NFT minters granted and revoked. */
export function createAdminMintersPort({ ableTo, minterDesk }: AdminKit): Pick<AdminPort, 'minters' | 'minterGrant' | 'minterRevoke' | 'minterSent'>
{
    return {
        async minters(me)
        {
            const actor = await ableTo(me, 'money');

            return actor === null ? null : await minterDesk.read(actor);
        },
        async minterGrant(me, contract, input)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null ? null : await minterDesk.ask(actor, contract, true, input.reason);
        },
        async minterRevoke(me, contract, input)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null ? null : await minterDesk.ask(actor, contract, false, input.reason);
        },
        async minterSent(me, change, input)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null ? null : await minterDesk.sent(actor, change, input.hash);
        }
    };
}
