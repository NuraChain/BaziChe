/** Shop: looks for sale, orders and what people own and wear. The module's public surface. */
import { EquippedItem } from './entities/equipped-item.entity.ts';
import { OwnedItem } from './entities/owned-item.entity.ts';
import { ShopCollection } from './entities/shop-collection.entity.ts';
import { ShopItem } from './entities/shop-item.entity.ts';
import { ShopOrder } from './entities/shop-order.entity.ts';

export * from './shop.contract.ts';
export {
    BUNDLE_OFF_BPS,
    type BundleId,
    bundleOf,
    bundlePriceFor,
    BUNDLES,
    CELEBRATION_SLOT,
    COLLECTION_BLURBS,
    COLLECTION_NAMES,
    FEATURED_FIRST,
    fitsSlot,
    GAME_SLOTS,
    isItemId,
    isSlot,
    type ItemId,
    LEGENDARY_COLLECTIONS,
    LEGENDARY_TIER_OF,
    type LookId,
    lookOf,
    LOOKS,
    NURA,
    PROFILE_SLOTS,
    SHOP_COLLECTIONS,
    SHOP_KINDS,
    SHOP_SLOTS,
    SHOP_TIERS,
    type ShopBundle,
    type ShopGame,
    type ShopKind,
    type ShopLook,
    type ShopSlot,
    type ShopTier,
    SLOT_IDS,
    tableSlotsOf,
    TIER_OF,
    TIER_PRICE,
    tierOf
} from './shop.catalogue.ts';
export {
    chosenIn,
    listLookColumns,
    PROFILE_LOOKS,
    type ProfileLookColumn,
    profileLookColumns,
    type ProfileLooks,
    worn
} from './shop.looks.ts';
export { createOrderService, type OrderHooks, refundAsked, type ShopSweep } from './shop.orders.ts';
export { createShopPort, type ShopPortDeps } from './shop.port.ts';
export { isRepricePercent, movedBy, type Priced, REPRICE_LEAST, REPRICE_MOST, repriced } from './shop.reprice.ts';
export { shopRoutes } from './shop.routes.ts';
export { createShopService, type LooksReader, shopRefusal, type TableLook } from './shop.service.ts';
export { EquippedItem, OwnedItem, ShopCollection, ShopItem, ShopOrder };

/** The module's entities, for the data source. */
export const SHOP_ENTITIES = [EquippedItem, OwnedItem, ShopCollection, ShopItem, ShopOrder];
