import type { PageRoute } from '@azerothjs/kit';

import { chunk } from '../../shared/lib/chunks.ts';
import { defineMeta } from '../../shared/lib/route-meta.ts';

/** The lobby, a game's page, the tables, watching and the leaderboard, under /app. */
export const gamesAppRoutes: PageRoute[] = [
    { path: '', lazy: chunk(() => import('./pages/home.page.ts')), meta: defineMeta({ title: 'app.nav.home', tab: 'home' }) },
    { path: 'games', lazy: chunk(() => import('./pages/games.page.ts')), meta: defineMeta({ title: 'app.nav.games', tab: 'games' }) },
    { path: 'watch', lazy: chunk(() => import('./pages/watch.page.ts')), meta: defineMeta({ title: 'watch.page.title', tab: 'watch', parent: '/app/games' }) },
    { path: 'games/:slug', lazy: chunk(() => import('./pages/game.page.ts')), meta: defineMeta({ tab: 'games', parent: '/app/games' }) },
    { path: 'games/:slug/create', lazy: chunk(() => import('./pages/create-game.page.ts')), meta: defineMeta({ title: 'create.title', tab: 'games', parent: '/app/games/:slug' }) },
    { path: 'play/:id/invite/:token', lazy: chunk(() => import('./pages/play.page.ts')), meta: defineMeta({ tab: 'games', parent: '/app/games', immersive: true }) },
    { path: 'play/:id', lazy: chunk(() => import('./pages/play.page.ts')), meta: defineMeta({ tab: 'games', parent: '/app/games', immersive: true }) },
    { path: 'leaderboard', lazy: chunk(() => import('./pages/leaderboard.page.ts')), meta: defineMeta({ title: 'app.nav.leaderboard', tab: 'leaderboard' }) }
];
