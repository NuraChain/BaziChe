/** Notifications: what a person is told, in the app and by push. The module's public surface. */
import { Notification } from './entities/notification.entity.ts';
import { PushSubscription } from './entities/push-subscription.entity.ts';

export * from './notifications.contract.ts';
export { isNotice, type Notice, NOTICE_OF, NOTICES } from './notifications.notices.ts';
export { createNotifyPort, type NotifyPortDeps } from './notifications.port.ts';
export { makePushKeys, pushKeys, subjectOf } from './notifications.push-keys.ts';
export { PUSH_TIMEOUT_MS, type PushOutcome, sendPush, type VapidKeys, vapidToken } from './notifications.push.ts';
export { notificationsRoutes } from './notifications.routes.ts';
export { createNotifyService, type NotificationRow, PAGE } from './notifications.service.ts';
export { Notification, PushSubscription };

/** The module's entities, for the data source. */
export const NOTIFICATIONS_ENTITIES = [Notification, PushSubscription];
