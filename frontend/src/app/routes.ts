import type { PageRoute } from '@azerothjs/kit';

import { chunk } from '../lib/chunks.ts';
import { requireSession } from '../features/account/lib/guards.ts';
import { defineMeta } from '../lib/route-meta.ts';
import { supportAppRoutes } from '../features/support/routes.ts';
import { accountAppRoutes, accountRoutes } from '../features/account/routes.ts';
import { socialAppRoutes, socialRoutes } from '../features/social/routes.ts';
import { chatAppRoutes } from '../features/chat/routes.ts';
import { channelsAppRoutes } from '../features/channels/routes.ts';
import { groupsAppRoutes } from '../features/groups/routes.ts';
import { notificationsAppRoutes } from '../features/notifications/routes.ts';
import { adminRoutes } from '../features/admin/routes.ts';
import { gamesAppRoutes } from '../features/games/routes.ts';
import { shopAppRoutes } from '../features/shop/routes.ts';
import { walletAppRoutes } from '../features/wallet/routes.ts';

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
