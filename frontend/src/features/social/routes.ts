import type { PageRoute } from '@azerothjs/kit';

import { chunk } from '../../shared/lib/chunks.ts';
import { defineMeta } from '../../shared/lib/route-meta.ts';
import { signedOutPerson } from '../account/lib/guards.ts';

/** A player's public profile, for a reader who is not signed in. */
export const socialRoutes: PageRoute[] = [
    {
        path: '/people/:handle',
        lazy: chunk(() => import('./pages/public-person.page.ts')),
        render: 'client',
        guard: signedOutPerson
    }
];

/** Friends, people, discovery and search, under /app. */
export const socialAppRoutes: PageRoute[] = [
    { path: 'friends', lazy: chunk(() => import('./pages/friends.page.ts')), meta: defineMeta({ title: 'app.nav.friends', tab: 'friends' }) },
    { path: 'people/:handle', lazy: chunk(() => import('./pages/person.page.ts')), meta: defineMeta({ tab: 'friends', parent: '/app/friends' }) },
    { path: 'discover', lazy: chunk(() => import('./pages/discover.page.ts')), meta: defineMeta({ title: 'app.nav.discover', tab: 'discover' }) },
    { path: 'search', lazy: chunk(() => import('./pages/search.page.ts')), meta: defineMeta({ title: 'app.nav.search', tab: 'search' }) }
];
