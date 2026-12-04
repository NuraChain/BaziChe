import type { PageRoute } from '@azerothjs/kit';

import { chunk } from '../../shared/lib/chunks.ts';
import { defineMeta } from '../../shared/lib/route-meta.ts';

/** The reader's NFTs and a match's fairness check, under /app. */
export const walletAppRoutes: PageRoute[] = [
    { path: 'me/nfts', lazy: chunk(() => import('./pages/nfts.page.ts')), meta: defineMeta({ title: 'nfts.title', tab: 'me', parent: '/app/me' }) },
    { path: 'me/wallet/check/:id', lazy: chunk(() => import('./pages/check.page.ts')), meta: defineMeta({ title: 'fair.title', tab: 'me', parent: '/app/me' }) }
];
