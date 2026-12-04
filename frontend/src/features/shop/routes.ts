import type { PageRoute } from '@azerothjs/kit';

import { chunk } from '../../shared/lib/chunks.ts';
import { defineMeta } from '../../shared/lib/route-meta.ts';

/** The shop, a reader's collection and the lab, under /app. */
export const shopAppRoutes: PageRoute[] = [
    { path: 'shop', lazy: chunk(() => import('./pages/shop.page.ts')), meta: defineMeta({ title: 'shop.title', tab: 'shop' }) },
    { path: 'shop/collection', lazy: chunk(() => import('./pages/collection.page.ts')), meta: defineMeta({ title: 'shop.collection.title', tab: 'shop', parent: '/app/shop', ownClose: true }) },
    { path: 'shop/lab', lazy: chunk(() => import('./pages/lab.page.ts')), meta: defineMeta({ title: 'shop.lab.title', tab: 'shop', parent: '/app/shop' }) }
];
