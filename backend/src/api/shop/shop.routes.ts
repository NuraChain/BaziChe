import { feature } from '@azerothjs/http/api';
import { offChain, type SessionGuard } from '../../core/http/auth.ts';
import { walletCall } from '../../core/lib/wire.ts';
import {
    shopBalance,
    shopChooseInput,
    shopCollection,
    shopEarnings,
    shopOrder,
    shopOrderInput,
    shopOrders,
    shopOrdersQuery,
    shopPurchase,
    shopSentInput,
    shopState
} from './shop.schema.ts';
import type { ShopPort } from './shop.types.ts';

/** Shop: looks for sale, orders and what people own and wear: the routes. */
export function shopRoutes(ports: { shop: ShopPort }, session: SessionGuard)
{
    return {
        shop: feature('/shop', [session], (routes) => ({
            // A guest browses the shop as it does a closed one: the looks and their prices, nothing to pay with.
            state: routes.get('/', { output: shopState }, async (context) =>
            {
                const state = await ports.shop.state(context.principal.userId);

                return context.principal.guest === true && state.open
                    ? { open: false as const, items: state.items, featured: state.featured, may: state.may, ...(state.free === true ? { free: true as const } : {}) }
                    : state;
            }),

            balance: routes.get('/balance', { output: shopBalance }, (context) => ports.shop.balance(context.principal.userId)),

            collection: routes.get('/collection', { output: shopCollection }, (context) => ports.shop.collection(context.principal.userId)),

            choose: routes.post('/chosen', { input: shopChooseInput, output: shopCollection },
                (context) => ports.shop.choose(context.principal.userId, context.input.slot, context.input.item ?? null)),

            /**
             * An order, and the purchase the reader's wallet sends to pay it. Nothing is delivered
             * for the answer: the look arrives when `ArcadeShop` says the order was paid. The one
             * wallet whose own looks are free is given the look in the answer, and pays nothing.
             */
            order: routes.post('/orders', { input: shopOrderInput, output: shopPurchase }, (context) =>
            {
                offChain(context.principal);
                return ports.shop.purchase(context.principal.userId, context.input.item, context.input.for);
            }),

            orders: routes.get('/orders', { query: shopOrdersQuery, output: shopOrders },
                (context) => ports.shop.orders(context.principal.userId, context.query.cursor ?? null)),

            one: routes.get('/orders/:id', { output: shopOrder }, (context) => ports.shop.one(context.principal.userId, context.params.id)),

            sent: routes.post('/orders/:id/sent', { input: shopSentInput, output: shopOrder },
                (context) => ports.shop.sent(context.principal.userId, context.params.id, context.input.hash)),

            earnings: routes.get('/earnings', { output: shopEarnings }, (context) => ports.shop.earnings(context.principal.userId)),

            claim: routes.post('/earnings/claim', { output: walletCall }, (context) =>
            {
                offChain(context.principal);
                return ports.shop.claim(context.principal.userId);
            })
        }))
    };
}
