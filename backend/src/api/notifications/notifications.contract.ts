/**
 * What the notifications module lets the browser and other modules' schemas see: its schemas, the types
 * they infer, its port and its rules. Nothing here reaches the database; another module's schemas,
 * types and routes import this file rather than `index.ts`, so the browser's typecheck never meets
 * a decorated entity.
 */
export {
    notification,
    notificationKind,
    notificationPage,
    notificationQuery,
    notificationRef,
    pushEndpoint,
    pushKey,
    pushSubscribeInput
} from './notifications.schema.ts';
export { type Notification, type NotificationKind, type NotificationPage, type NotifyPort } from './notifications.types.ts';
export { isNotice, type Notice, NOTICE_OF, NOTICES } from './notifications.notices.ts';
export { notificationsRoutes } from './notifications.routes.ts';
