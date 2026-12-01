import { feature } from '@azerothjs/http/api';
import type { SessionGuard } from '../../core/http/auth.ts';
import { ack } from '../../core/lib/wire.ts';
import { notificationPage, notificationQuery, pushEndpoint, pushKey, pushSubscribeInput } from './notifications.schema.ts';
import type { NotifyPort } from './notifications.types.ts';

/** Notifications: what a person is told, in the app and by push: the routes. */
export function notificationsRoutes(ports: { notify: NotifyPort }, session: SessionGuard)
{
    return {
        /**
         * Notifications, and the browsers that asked to be woken about them.
         *
         * Every route is mine-only, and the WHERE clause is the authorisation rather than a check
         * before it: a notification belonging to somebody else is not refused differently from one
         * that does not exist.
         */
        notifications: feature('/notifications', [session], (routes) => ({
            list: routes.get('/', { output: notificationPage, query: notificationQuery },
                (context) => ports.notify.page(context.principal.userId, context.query.cursor, context.query.notice)),

            read: routes.post('/:id/read', { output: ack }, async (context) =>
            {
                await ports.notify.markRead(context.principal.userId, context.params.id);
                return { ok: true };
            }),

            readAll: routes.post('/read-all', { output: ack }, async (context) =>
            {
                await ports.notify.markAllRead(context.principal.userId);
                return { ok: true };
            }),

            dismiss: routes.post('/:id/dismiss', { output: ack }, async (context) =>
            {
                await ports.notify.dismiss(context.principal.userId, context.params.id);
                return { ok: true };
            }),

            /**
             * The key a browser subscribes with.
             *
             * The server's own, made once and kept (`push-keys.ts`). Absent only while it cannot
             * reach the one it keeps, and the client then subscribes to nothing this time and asks
             * again on its next start.
             */
            pushKey: routes.get('/push', { output: pushKey }, async () =>
            {
                const key = await ports.notify.pushKey();
                return key === undefined ? {} : { key };
            }),

            subscribe: routes.post('/push', { input: pushSubscribeInput, output: ack }, async (context) =>
            {
                await ports.notify.subscribe(context.principal.userId, {
                    ...context.input,
                    userAgent: context.request.headers.get('user-agent') ?? ''
                });
                return { ok: true };
            }),

            unsubscribe: routes.post('/push/remove', { input: pushEndpoint, output: ack }, async (context) =>
            {
                await ports.notify.unsubscribe(context.principal.userId, context.input.endpoint);
                return { ok: true };
            })
        }))
    };
}
