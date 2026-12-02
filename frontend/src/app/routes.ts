import type { PageRoute } from '@azerothjs/kit';

import { chunk } from '../lib/chunks.ts';
import { enter, firstSection, requireAbility, requireAnonymous, requireSession, requireStaff, signedOutPerson } from '../lib/guards.ts';
import { defineMeta } from '../lib/route-meta.ts';

export const routes: PageRoute[] = [
    {
        path: '/',
        lazy: chunk(() => import('../pages/onboarding.page.ts')),
        render: 'client',
        guard: enter
    },
    {
        path: '/onboarding',
        lazy: chunk(() => import('../pages/onboarding.page.ts')),
        render: 'client',
        guard: requireAnonymous
    },
    {
        path: '/sign-in',
        lazy: chunk(() => import('../pages/sign-in.page.ts')),
        render: 'client',
        guard: requireAnonymous
    },
    {
        path: '/people/:handle',
        lazy: chunk(() => import('../pages/public-person.page.ts')),
        render: 'client',
        guard: signedOutPerson
    },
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
            { path: 'friends', lazy: chunk(() => import('../pages/app/friends.page.ts')), meta: defineMeta({ title: 'app.nav.friends', tab: 'friends' }) },
            { path: 'people/:handle', lazy: chunk(() => import('../pages/app/person.page.ts')), meta: defineMeta({ tab: 'friends', parent: '/app/friends' }) },
            { path: 'chats', lazy: chunk(() => import('../pages/app/chats.page.ts')), meta: defineMeta({ title: 'app.nav.chats', tab: 'chats', messenger: true }) },
            { path: 'chats/:id', lazy: chunk(() => import('../pages/app/chat.page.ts')), meta: defineMeta({ tab: 'chats', parent: '/app/chats', immersive: true, messenger: true }) },
            { path: 'channels/:slug', lazy: chunk(() => import('../pages/app/channel.page.ts')), meta: defineMeta({ tab: 'chats', parent: '/app/chats' }) },
            { path: 'groups/:id', lazy: chunk(() => import('../pages/app/group.page.ts')), meta: defineMeta({ tab: 'friends', parent: '/app/friends' }) },
            { path: 'g/:token', lazy: chunk(() => import('../pages/app/group-link.page.ts')), meta: defineMeta({ title: 'groups.linkPageHead', tab: 'friends', parent: '/app/friends' }) },
            { path: 'leaderboard', lazy: chunk(() => import('../pages/app/leaderboard.page.ts')), meta: defineMeta({ title: 'app.nav.leaderboard', tab: 'leaderboard' }) },
            { path: 'discover', lazy: chunk(() => import('../pages/app/discover.page.ts')), meta: defineMeta({ title: 'app.nav.discover', tab: 'discover' }) },
            { path: 'shop', lazy: chunk(() => import('../pages/app/shop.page.ts')), meta: defineMeta({ title: 'shop.title', tab: 'shop' }) },
            { path: 'shop/collection', lazy: chunk(() => import('../pages/app/collection.page.ts')), meta: defineMeta({ title: 'shop.collection.title', tab: 'shop', parent: '/app/shop' }) },
            { path: 'shop/lab', lazy: chunk(() => import('../pages/app/lab.page.ts')), meta: defineMeta({ title: 'shop.lab.title', tab: 'shop', parent: '/app/shop' }) },
            { path: 'search', lazy: chunk(() => import('../pages/app/search.page.ts')), meta: defineMeta({ title: 'app.nav.search', tab: 'search' }) },
            { path: 'notifications', lazy: chunk(() => import('../pages/app/notifications.page.ts')), meta: defineMeta({ title: 'app.nav.notifications', tab: 'notifications', parent: '/app' }) },
            { path: 'me', lazy: chunk(() => import('../pages/app/me.page.ts')), meta: defineMeta({ title: 'app.nav.profile', tab: 'me' }) },
            { path: 'me/nfts', lazy: chunk(() => import('../pages/app/nfts.page.ts')), meta: defineMeta({ title: 'nfts.title', tab: 'me', parent: '/app/me' }) },
            { path: 'me/wallet', lazy: chunk(() => import('../pages/app/wallet.page.ts')), meta: defineMeta({ title: 'vault.title', tab: 'me', parent: '/app/me' }) },
            { path: 'me/wallet/check/:id', lazy: chunk(() => import('../pages/app/check.page.ts')), meta: defineMeta({ title: 'fair.title', tab: 'me', parent: '/app/me/wallet' }) },
            { path: 'support', lazy: chunk(() => import('../pages/app/support.page.ts')), meta: defineMeta({ title: 'support.title', tab: 'support', parent: '/app/me/settings' }) },
            { path: 'support/:id', lazy: chunk(() => import('../pages/app/support.page.ts')), meta: defineMeta({ title: 'support.title', tab: 'support', parent: '/app/support' }) },
            { path: 'me/settings', lazy: chunk(() => import('../pages/app/settings.page.ts')), meta: defineMeta({ title: 'app.nav.settings', tab: 'settings', parent: '/app/me' }) },
            { path: 'me/devices', lazy: chunk(() => import('../pages/app/devices.page.ts')), meta: defineMeta({ title: 'devices.title', tab: 'settings', parent: '/app/me/settings' }) },
            { path: '*rest', lazy: chunk(() => import('./pages/missing.page.ts')), meta: defineMeta({ title: 'page.missing.title' }) }
        ]
    }
];
