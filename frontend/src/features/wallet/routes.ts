import type { PageRoute } from '@azerothjs/kit';

import { chunk } from '../../shared/lib/chunks.ts';
import { defineMeta } from '../../shared/lib/route-meta.ts';

/** A match's fairness check, under /app. */
export const walletAppRoutes: PageRoute[] = [
    { path: 'me/wallet/check/:id', lazy: chunk(() => import('./pages/check.page.ts')), meta: defineMeta({ title: 'fair.title', tab: 'me', parent: '/app/me' }) }
];
