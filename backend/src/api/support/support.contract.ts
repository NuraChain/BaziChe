/**
 * What the support module lets the browser and other modules' schemas see: its schemas, the types
 * they infer, its port and its rules. Nothing here reaches the database; another module's schemas,
 * types and routes import this file rather than `index.ts`, so the browser's typecheck never meets
 * a decorated entity.
 */
export {
    supportCreate,
    supportList,
    supportListQuery,
    supportRef,
    supportReply,
    supportThread,
    supportThreadQuery
} from './support.schema.ts';
export {
    type SupportCreate,
    type SupportList,
    type SupportListQuery,
    type SupportPort,
    type SupportReply,
    type SupportThread
} from './support.types.ts';
export { supportRoutes } from './support.routes.ts';
export {
    BODY_LIMIT,
    MESSAGES_PER_PAGE,
    SUBJECT_LIMIT,
    SUPPORT_ID,
    SUPPORT_STATES,
    type SupportStatus,
    TICKETS_PER_PAGE
} from './support.rules.ts';
