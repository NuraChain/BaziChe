import type { PageRoute } from '@azerothjs/kit';

import { accountAppRoutes, accountRoutes } from '../features/account/routes.ts';
import { adminRoutes } from '../features/admin/routes.ts';
import { channelsAppRoutes } from '../features/channels/routes.ts';
import { chatAppRoutes } from '../features/chat/routes.ts';
import { gamesAppRoutes } from '../features/games/routes.ts';
import { groupsAppRoutes } from '../features/groups/routes.ts';
import { notificationsAppRoutes } from '../features/notifications/routes.ts';
import { shopAppRoutes } from '../features/shop/routes.ts';
import { socialAppRoutes, socialRoutes } from '../features/social/routes.ts';
import { supportAppRoutes } from '../features/support/routes.ts';
import { walletAppRoutes } from '../features/wallet/routes.ts';
import { chunk } from '../shared/lib/chunks.ts';
import { requireSession } from '../features/account/lib/guards.ts';
import { defineMeta } from '../shared/lib/route-meta.ts';

/**
 * Every route, from the features that own them. This file only combines them: a page, its path,
 * guard and render mode are declared in its feature's routes.ts. The router takes the first match,
 * so the catch-all stays last.
 */
export const routes: PageRoute[] = [
    ...accountRoutes,
    ...socialRoutes,
    ...adminRoutes,
    {
        path: '/app',
        lazy: chunk(() => import('./shell/app-shell.component.ts')),
        render: 'client',
        guard: requireSession,
        children: [
            ...gamesAppRoutes,
            ...socialAppRoutes,
            ...chatAppRoutes,
            ...channelsAppRoutes,
            ...groupsAppRoutes,
            ...shopAppRoutes,
            ...notificationsAppRoutes,
            ...accountAppRoutes,
            ...walletAppRoutes,
            ...supportAppRoutes,
            { path: '*rest', lazy: chunk(() => import('./pages/missing.page.ts')), meta: defineMeta({ title: 'page.missing.title' }) }
        ]
    }
];
