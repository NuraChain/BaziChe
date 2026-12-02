import type { PageRoute } from '@azerothjs/kit';

import { chunk } from '../../shared/lib/chunks.ts';
import { defineMeta } from '../../shared/lib/route-meta.ts';

/** A group's page, and the page an invite link opens, under /app. */
export const groupsAppRoutes: PageRoute[] = [
    { path: 'groups/:id', lazy: chunk(() => import('./pages/group.page.ts')), meta: defineMeta({ tab: 'friends', parent: '/app/friends' }) },
    { path: 'g/:token', lazy: chunk(() => import('./pages/group-link.page.ts')), meta: defineMeta({ title: 'groups.linkPageHead', tab: 'friends', parent: '/app/friends' }) }
];
