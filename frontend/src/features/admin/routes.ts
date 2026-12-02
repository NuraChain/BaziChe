import type { PageRoute } from '@azerothjs/kit';

import { chunk } from '../../shared/lib/chunks.ts';
import { firstSection, requireAbility, requireStaff } from '../account/lib/guards.ts';

/** The staff's console: its shell, and a page per section, each behind its ability. */
export const adminRoutes: PageRoute[] = [
    {
        path: '/admin',
        lazy: chunk(() => import('./components/admin-shell.component.ts')),
        render: 'client',
        guard: requireStaff,
        children: [
            { path: '', lazy: chunk(() => import('./pages/overview.page.ts')), guard: firstSection },
            { path: 'overview', lazy: chunk(() => import('./pages/overview.page.ts')), guard: requireAbility('overview') },
            { path: 'live', lazy: chunk(() => import('./pages/live.page.ts')), guard: requireAbility('live') },
            { path: 'people', lazy: chunk(() => import('./pages/people.page.ts')), guard: requireAbility('people') },
            { path: 'people/:handle', lazy: chunk(() => import('./pages/person.page.ts')), guard: requireAbility('people') },
            { path: 'support', lazy: chunk(() => import('./pages/support.page.ts')), guard: requireAbility('support') },
            { path: 'support/:id', lazy: chunk(() => import('./pages/support.page.ts')), guard: requireAbility('support') },
            { path: 'reports', lazy: chunk(() => import('./pages/reports.page.ts')), guard: requireAbility('reports') },
            { path: 'reports/:id', lazy: chunk(() => import('./pages/report.page.ts')), guard: requireAbility('reports') },
            { path: 'play', lazy: chunk(() => import('./pages/play.page.ts')), guard: requireAbility('play') },
            { path: 'shop', lazy: chunk(() => import('./pages/shop.page.ts')), guard: requireAbility('shop') },
            { path: 'system', lazy: chunk(() => import('./pages/system.page.ts')), guard: requireAbility('system') },
            { path: 'notice', lazy: chunk(() => import('./pages/notice.page.ts')), guard: requireAbility('notice') },
            { path: 'seasons', lazy: chunk(() => import('./pages/seasons.page.ts')), guard: requireAbility('seasons') },
            { path: 'money', lazy: chunk(() => import('./pages/money.page.ts')), guard: requireAbility('money') },
            { path: 'money/checks', lazy: chunk(() => import('./pages/checks.page.ts')), guard: requireAbility('money') },
            { path: 'staff', lazy: chunk(() => import('./pages/staff.page.ts')), guard: requireAbility('staff') },
            { path: 'log', lazy: chunk(() => import('./pages/log.page.ts')), guard: requireAbility('log') },
            { path: '*rest', lazy: chunk(() => import('./pages/missing.page.ts')) }
        ]
    }
];
