import type { PageRoute } from '@azerothjs/kit';

import { chunk } from '../../lib/chunks.ts';
import { defineMeta } from '../../lib/route-meta.ts';

/** The notifications list, under /app. */
export const notificationsAppRoutes: PageRoute[] = [
    { path: 'notifications', lazy: chunk(() => import('./pages/notifications.page.ts')), meta: defineMeta({ title: 'app.nav.notifications', tab: 'notifications', parent: '/app' }) }
];
