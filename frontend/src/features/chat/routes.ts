import type { PageRoute } from '@azerothjs/kit';

import { chunk } from '../../shared/lib/chunks.ts';
import { defineMeta } from '../../shared/lib/route-meta.ts';

/** The messenger, under /app. */
export const chatAppRoutes: PageRoute[] = [
    { path: 'chats', lazy: chunk(() => import('./pages/chats.page.ts')), meta: defineMeta({ title: 'app.nav.chats', tab: 'chats', messenger: true }) },
    { path: 'chats/:id', lazy: chunk(() => import('./pages/chat.page.ts')), meta: defineMeta({ tab: 'chats', parent: '/app/chats', immersive: true, messenger: true }) }
];
