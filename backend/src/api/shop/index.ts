/** Shop: looks for sale, orders and what people own and wear. The module's public surface. */
import { EquippedItem } from './entities/equipped-item.entity.ts';
import { OwnedItem } from './entities/owned-item.entity.ts';
import { ShopCollection } from './entities/shop-collection.entity.ts';
import { ShopItem } from './entities/shop-item.entity.ts';
import { ShopOrder } from './entities/shop-order.entity.ts';

export * from './shop.contract.ts';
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
export { shopRoutes } from './shop.routes.ts';
export { createShopService, type LooksReader, shopRefusal, type TableLook } from './shop.service.ts';
export { EquippedItem, OwnedItem, ShopCollection, ShopItem, ShopOrder };

/** The module's entities, for the data source. */
export const SHOP_ENTITIES = [EquippedItem, OwnedItem, ShopCollection, ShopItem, ShopOrder];
