import type { AdminPort } from '../admin.types.ts';
import type { AdminKit } from '../admin.port.ts';

/** The admin port's part for the markets' money and operator. */
export function createAdminMarketsPort({ ableTo, marketsFunds }: AdminKit): Pick<AdminPort, 'marketsMoney' | 'marketsOperator'>
{
    return {
        async marketsMoney(me)
        {
            const actor = await ableTo(me, 'money');

            return actor === null || actor.address === null ? null : await marketsFunds.standing(actor.address);
        },
        async marketsOperator(me, address)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null || actor.address === null ? null : await marketsFunds.operator(actor.address, address);
        }
    };
}
