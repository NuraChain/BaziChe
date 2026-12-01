import type { WriteListener } from '../../core/realtime/live.ts';
import { NOTICE_OF, isNotice } from './notifications.notices.ts';
import type { VapidKeys } from './notifications.push.ts';
import type { NotificationRow, createNotifyService } from './notifications.service.ts';
import type { Notification, NotifyPort } from './notifications.types.ts';

/** What createNotifyPort is given by the composition root. */
export interface NotifyPortDeps
{
    notify: ReturnType<typeof createNotifyService>;
    live?: WriteListener;
    keys: () => Promise<VapidKeys>;
}

/** Notifications: what a person is told, in the app and by push: the port the routes call. */
export function createNotifyPort({ notify, live, keys }: NotifyPortDeps): NotifyPort
{
    const asNotification = (row: NotificationRow) =>
    {
        const item: Notification = {
            id: row.id,
            kind: row.kind,
            ref: row.ref,
            count: row.count,
            at: row.created_at.toISOString(),
            read: row.read_at !== null
        };
        if (row.actor !== null)
        {
            item.actor = row.actor;
        }
        return item;
    };

    return {
        async page(me, cursor, notice)
        {
            const kinds = notice !== undefined && isNotice(notice)
                ? Object.keys(NOTICE_OF).filter((kind) => NOTICE_OF[kind] === notice)
                : null;
            const page = await notify.page(me, cursor, kinds);

            return {
                items: page.items.map(asNotification),
                hasMore: page.hasMore,
                unread: await notify.unread(me),
                ...(page.cursor === undefined ? {} : { cursor: page.cursor })
            };
        },

        async markRead(me, id)
        {
            await notify.markRead(me, id);
            live?.selfChanged(me, 'notifications');
        },

        async markAllRead(me)
        {
            await notify.markAllRead(me);
            live?.selfChanged(me, 'notifications');
        },

        async dismiss(me, id)
        {
            await notify.dismiss(me, id);
            live?.selfChanged(me, 'notifications');
        },

        pushKey: async () => (await keys().catch(() => null))?.publicKey,

        subscribe: (me, input) => notify.subscribe(me, input),
        unsubscribe: (me, endpoint) => notify.unsubscribe(me, endpoint)
    };
}
