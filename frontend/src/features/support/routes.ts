import type { PageRoute } from '@azerothjs/kit';

import { chunk } from '../../shared/lib/chunks.ts';
import { defineMeta } from '../../shared/lib/route-meta.ts';

/** The support desk, under /app: a reader's own tickets. */
export const supportAppRoutes: PageRoute[] = [
    { path: 'support', lazy: chunk(() => import('./pages/support.page.ts')), meta: defineMeta({ title: 'support.title', tab: 'support', parent: '/app/me/settings' }) },
    { path: 'support/:id', lazy: chunk(() => import('./pages/support.page.ts')), meta: defineMeta({ title: 'support.title', tab: 'support', parent: '/app/support' }) }
];
