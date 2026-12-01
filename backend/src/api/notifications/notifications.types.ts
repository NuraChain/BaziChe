import type { Infer } from '@azerothjs/schema';
import type { notificationKind, notification, notificationPage } from './notifications.schema.ts';

export type NotificationKind = Infer<typeof notificationKind>;

export type Notification = Infer<typeof notification>;

export type NotificationPage = Infer<typeof notificationPage>;

/**
 * Notifications, and the browsers that asked to be woken about them.
 *
 * Nothing here composes a sentence. A notification is a kind, an actor, a count and a reference;
 * the client says it in the reader's language at the moment it is read.
 */
export interface NotifyPort
{
    page(me: string, cursor: string | undefined, notice?: string): Promise<NotificationPage>;
    markRead(me: string, id: string): Promise<void>;
    markAllRead(me: string): Promise<void>;
    dismiss(me: string, id: string): Promise<void>;

    /** The public key a browser subscribes with, or nothing while the server cannot reach its own. */
    pushKey(): Promise<string | undefined>;

    subscribe(me: string, input: { endpoint: string; p256dh: string; auth: string; userAgent: string }): Promise<void>;
    unsubscribe(me: string, endpoint: string): Promise<void>;
}
