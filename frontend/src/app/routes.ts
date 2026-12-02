import type { PageRoute } from '@azerothjs/kit';

import { chunk } from '../lib/chunks.ts';
import { firstSection, requireAbility, requireSession, requireStaff } from '../features/account/lib/guards.ts';
import { defineMeta } from '../lib/route-meta.ts';
import { supportAppRoutes } from '../features/support/routes.ts';
import { accountAppRoutes, accountRoutes } from '../features/account/routes.ts';
import { socialAppRoutes, socialRoutes } from '../features/social/routes.ts';
import { chatAppRoutes } from '../features/chat/routes.ts';
import { channelsAppRoutes } from '../features/channels/routes.ts';
import { groupsAppRoutes } from '../features/groups/routes.ts';
import { notificationsAppRoutes } from '../features/notifications/routes.ts';

export const routes: PageRoute[] = [
    ...accountRoutes,
    ...socialRoutes,
    {
        path: '/admin',
        lazy: chunk(() => import('../components/admin/admin-shell.component.ts')),
        render: 'client',
        guard: requireStaff,
        children: [
            { path: '', lazy: chunk(() => import('../pages/admin/overview.page.ts')), guard: firstSection },
            { path: 'overview', lazy: chunk(() => import('../pages/admin/overview.page.ts')), guard: requireAbility('overview') },
            { path: 'live', lazy: chunk(() => import('../pages/admin/live.page.ts')), guard: requireAbility('live') },
            { path: 'people', lazy: chunk(() => import('../pages/admin/people.page.ts')), guard: requireAbility('people') },
            { path: 'people/:handle', lazy: chunk(() => import('../pages/admin/person.page.ts')), guard: requireAbility('people') },
            { path: 'support', lazy: chunk(() => import('../pages/admin/support.page.ts')), guard: requireAbility('support') },
            { path: 'support/:id', lazy: chunk(() => import('../pages/admin/support.page.ts')), guard: requireAbility('support') },
            { path: 'reports', lazy: chunk(() => import('../pages/admin/reports.page.ts')), guard: requireAbility('reports') },
            { path: 'reports/:id', lazy: chunk(() => import('../pages/admin/report.page.ts')), guard: requireAbility('reports') },
            { path: 'play', lazy: chunk(() => import('../pages/admin/play.page.ts')), guard: requireAbility('play') },
            { path: 'shop', lazy: chunk(() => import('../pages/admin/shop.page.ts')), guard: requireAbility('shop') },
            { path: 'system', lazy: chunk(() => import('../pages/admin/system.page.ts')), guard: requireAbility('system') },
            { path: 'notice', lazy: chunk(() => import('../pages/admin/notice.page.ts')), guard: requireAbility('notice') },
            { path: 'seasons', lazy: chunk(() => import('../pages/admin/seasons.page.ts')), guard: requireAbility('seasons') },
            { path: 'money', lazy: chunk(() => import('../pages/admin/money.page.ts')), guard: requireAbility('money') },
            { path: 'money/checks', lazy: chunk(() => import('../pages/admin/checks.page.ts')), guard: requireAbility('money') },
            { path: 'staff', lazy: chunk(() => import('../pages/admin/staff.page.ts')), guard: requireAbility('staff') },
            { path: 'log', lazy: chunk(() => import('../pages/admin/log.page.ts')), guard: requireAbility('log') },
            { path: '*rest', lazy: chunk(() => import('../pages/admin/missing.page.ts')) }
        ]
    },
    {
        path: '/app',
        lazy: chunk(() => import('./shell/app-shell.component.ts')),
        render: 'client',
        guard: requireSession,
        children: [
            { path: '', lazy: chunk(() => import('../pages/app/home.page.ts')), meta: defineMeta({ title: 'app.nav.home', tab: 'home' }) },
            { path: 'games', lazy: chunk(() => import('../pages/app/games.page.ts')), meta: defineMeta({ title: 'app.nav.games', tab: 'games' }) },
            { path: 'watch', lazy: chunk(() => import('../pages/app/watch.page.ts')), meta: defineMeta({ title: 'watch.page.title', tab: 'watch', parent: '/app/games' }) },
            { path: 'games/:slug', lazy: chunk(() => import('../pages/app/game.page.ts')), meta: defineMeta({ tab: 'games', parent: '/app/games' }) },
            { path: 'games/:slug/create', lazy: chunk(() => import('../pages/app/create-game.page.ts')), meta: defineMeta({ title: 'create.title', tab: 'games', parent: '/app/games/:slug' }) },
            { path: 'play/:id/invite/:token', lazy: chunk(() => import('../pages/app/play.page.ts')), meta: defineMeta({ tab: 'games', parent: '/app/games', immersive: true }) },
            { path: 'play/:id', lazy: chunk(() => import('../pages/app/play.page.ts')), meta: defineMeta({ tab: 'games', parent: '/app/games', immersive: true }) },
            ...socialAppRoutes,
            ...chatAppRoutes,
            ...channelsAppRoutes,
            ...groupsAppRoutes,
            { path: 'leaderboard', lazy: chunk(() => import('../pages/app/leaderboard.page.ts')), meta: defineMeta({ title: 'app.nav.leaderboard', tab: 'leaderboard' }) },
            { path: 'shop', lazy: chunk(() => import('../pages/app/shop.page.ts')), meta: defineMeta({ title: 'shop.title', tab: 'shop' }) },
            { path: 'shop/collection', lazy: chunk(() => import('../pages/app/collection.page.ts')), meta: defineMeta({ title: 'shop.collection.title', tab: 'shop', parent: '/app/shop' }) },
            { path: 'shop/lab', lazy: chunk(() => import('../pages/app/lab.page.ts')), meta: defineMeta({ title: 'shop.lab.title', tab: 'shop', parent: '/app/shop' }) },
            ...notificationsAppRoutes,
            ...accountAppRoutes,
            { path: 'me/nfts', lazy: chunk(() => import('../pages/app/nfts.page.ts')), meta: defineMeta({ title: 'nfts.title', tab: 'me', parent: '/app/me' }) },
            { path: 'me/wallet', lazy: chunk(() => import('../pages/app/wallet.page.ts')), meta: defineMeta({ title: 'vault.title', tab: 'me', parent: '/app/me' }) },
            { path: 'me/wallet/check/:id', lazy: chunk(() => import('../pages/app/check.page.ts')), meta: defineMeta({ title: 'fair.title', tab: 'me', parent: '/app/me/wallet' }) },
            ...supportAppRoutes,
            { path: '*rest', lazy: chunk(() => import('./pages/missing.page.ts')), meta: defineMeta({ title: 'page.missing.title' }) }
        ]
    }
];
