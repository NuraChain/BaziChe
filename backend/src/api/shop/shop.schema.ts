import { object, enumOf, array, union, number, literal, boolean } from '@azerothjs/schema';
import { string, walletCall } from '../../core/lib/wire.ts';
import { nftMark } from '../nfts/nfts.contract.ts';
import { SHOP_COLLECTIONS, SLOT_IDS } from './shop.catalogue.ts';
import { ORDER_STATES, OWNED_VIA, SHOP_MAY } from './shop.policy.ts';

/** A look of `domains/shop/catalogue.ts` the reader owns: how it came to them, when, and who gave it when it was a gift. */
export const ownedLook = object({
    item: string(),
    via: enumOf(OWNED_VIA),
    at: string(),
    from: string().optional(),

    /** The look minted, or being minted, into the reader's wallet. */
    nft: nftMark.optional()
});

/** Everything the reader owns and what they chose for each slot; a slot with nothing chosen is Classic. */
export const shopCollection = object({
    owned: array(ownedLook),
    chosen: array(object({ slot: enumOf(SLOT_IDS), item: string() }))
});

/** A look chosen for a slot, or Classic when `item` is left out. */
export const shopChooseInput = object({
    slot: enumOf(SLOT_IDS),
    item: string({ max: 40 }).optional()
});

/** A look or a bundle on sale, in wei, and its sale while one runs. What the shop does not list is not for sale. */
const shopPrice = object({
    id: string(),
    price: string(),
    sale: object({ price: string(), until: string() }).optional()
});

/** The shop as the reader finds it: not open here, or what is on sale, the featured collection, whether they may buy, and whether their own looks cost them nothing. */
export const shopState = union([
    object({
        open: literal(false),
        items: array(shopPrice),
        featured: enumOf(SHOP_COLLECTIONS),
        may: enumOf(SHOP_MAY),
        free: literal(true).optional()
    }),
    object({
        open: literal(true),
        chainId: number(),
        items: array(shopPrice),
        featured: enumOf(SHOP_COLLECTIONS),
        may: enumOf(SHOP_MAY),
        free: literal(true).optional()
    })
]);

/** A look or a bundle to buy, for the reader or, by handle, for a friend. */
export const shopOrderInput = object({
    item: string({ max: 40 }),
    for: string({ max: 40 }).optional()
});

/** One order the reader placed: what, for whom when it is a gift, its price in wei, where it stands and its transaction. */
export const shopOrder = object({
    id: string(),
    item: string(),
    for: string().optional(),
    price: string(),
    state: enumOf(ORDER_STATES),
    deadline: string(),
    hash: string().optional(),

    /** The word the shop refused the payment with, while the order is `failed`. */
    failure: string().optional(),

    /** Whether the sale gave anything: a look already owned by then gives nothing. */
    delivered: boolean().optional(),
    at: string(),
    paidAt: string().optional()
});

/** An order, and the purchase the reader's wallet sends to pay for it. */
/** An order and the call the buyer's wallet sends to pay it. */
export const shopPaying = object({ order: shopOrder, call: walletCall });

/** What Buy is answered with: an order to pay, or a look the reader is given at once and pays nothing for. */
export const shopPurchase = union([shopPaying, object({ given: literal(true) })]);

export const shopSentInput = object({ hash: string({ pattern: /^0x[0-9a-fA-F]{64}$/ }) });

export const shopOrders = object({ orders: array(shopOrder), cursor: string().optional() });

export const shopOrdersQuery = object({ cursor: string({ max: 80 }).optional() });

/** The NURA in the reader's wallet, in wei. */
export const shopBalance = object({ address: string(), wallet: string() });

/** What the shop owes the reader for the people they brought in, in wei, and the share of a sale it credits, in basis points. */
export const shopEarnings = object({ address: string(), earnings: string(), share: number() });

/**
 * What a player chose for one game's table, a look by kind; a kind left out is Classic. Every
 * player and every watcher of the game draws that player's things in it, and nobody else's.
 */
export const tableLook = object({
    dice: string().optional(),
    pawns: string().optional(),
    yard: string().optional(),
    back: string().optional(),
    face: string().optional(),
    felt: string().optional(),
    chips: string().optional(),
    checkers: string().optional(),
    home: string().optional(),
    pieces: string().optional(),
    celebration: string().optional()
});
