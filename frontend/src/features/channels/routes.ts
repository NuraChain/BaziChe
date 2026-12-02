import type { PageRoute } from '@azerothjs/kit';

import { chunk } from '../../shared/lib/chunks.ts';
import { defineMeta } from '../../shared/lib/route-meta.ts';

/** A channel's page, under /app. */
export const channelsAppRoutes: PageRoute[] = [
    { path: 'channels/:slug', lazy: chunk(() => import('./pages/channel.page.ts')), meta: defineMeta({ tab: 'chats', parent: '/app/chats' }) }
];
