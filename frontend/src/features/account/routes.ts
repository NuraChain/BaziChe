import type { PageRoute } from '@azerothjs/kit';

import { chunk } from '../../shared/lib/chunks.ts';
import { defineMeta } from '../../shared/lib/route-meta.ts';
import { requireAnonymous, toOnboarding } from './lib/guards.ts';

/** `/` is the onboarding, which is also the way back into an account; a signed-in reader goes on to Home. */
export const accountRoutes: PageRoute[] = [
    {
        path: '/',
        lazy: chunk(() => import('./pages/onboarding.page.ts')),
        render: 'client',
        guard: requireAnonymous
    },
    {
        path: '/onboarding',
        lazy: chunk(() => import('./pages/onboarding.page.ts')),
        render: 'client',
        guard: toOnboarding
    }
];

/** The reader's own profile, settings and devices, under /app. */
export const accountAppRoutes: PageRoute[] = [
    { path: 'me', lazy: chunk(() => import('./pages/me.page.ts')), meta: defineMeta({ title: 'app.nav.profile', tab: 'me' }) },
    { path: 'me/settings', lazy: chunk(() => import('./pages/settings.page.ts')), meta: defineMeta({ title: 'app.nav.settings', tab: 'settings', parent: '/app/me' }) },
    { path: 'me/devices', lazy: chunk(() => import('./pages/devices.page.ts')), meta: defineMeta({ title: 'devices.title', tab: 'settings', parent: '/app/me/settings' }) }
];
