import type { AdminPort } from '../admin.types.ts';
import type { AdminKit } from '../admin.port.ts';

/** The admin port's part for the shop's items, orders, money and seller. */
export function createAdminShopPort({ ableTo, looksShop, shopFunds, shopAdmin }: AdminKit): Pick<AdminPort, 'shop' | 'shopItem' | 'shopFeature' | 'shopReprice' | 'shopOrders' | 'shopMoney' | 'shopWithdraw' | 'shopShare' | 'shopSeller' | 'shopPause' | 'shopRefund'>
{
    return {
        async shop(me)
        {
            return await ableTo(me, 'shop') === null ? null : await shopAdmin.read();
        },
        async shopItem(me, id, input)
        {
            const actor = await ableTo(me, 'shop');

            if (actor === null || await shopAdmin.change(actor, id, input, input.reason) === null)
            {
                return null;
            }

            return await shopAdmin.read();
        },
        async shopFeature(me, input)
        {
            const actor = await ableTo(me, 'shop');

            if (actor === null)
            {
                return null;
            }

            await shopAdmin.feature(actor, input.collection, input.reason);

            return await shopAdmin.read();
        },
        async shopReprice(me, input)
        {
            const actor = await ableTo(me, 'shop');

            if (actor === null)
            {
                return null;
            }

            await shopAdmin.reprice(actor, input.percent, input.reason);

            return await shopAdmin.read();
        },
        async shopOrders(me, query)
        {
            return await ableTo(me, 'shop') === null ? null : { ...await shopAdmin.orders(query), ...(looksShop.configured ? { chainId: looksShop.chainId } : {}) };
        },
        async shopMoney(me)
        {
            const actor = await ableTo(me, 'money');

            return actor === null || actor.address === null ? null : await shopFunds.standing(actor.address);
        },
        async shopWithdraw(me, amount)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null || actor.address === null ? null : await shopFunds.withdraw(actor.address, amount);
        },
        async shopShare(me, bps)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null || actor.address === null ? null : await shopFunds.share(actor.address, bps);
        },
        async shopSeller(me, address)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null || actor.address === null ? null : await shopFunds.seller(actor.address, address);
        },
        async shopPause(me, paused)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null || actor.address === null ? null : await shopFunds.pause(actor.address, paused);
        },
        async shopRefund(me, order, input)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null || actor.address === null ? null : await shopFunds.refund(actor, actor.address, order, input.reason);
        }
    };
}
