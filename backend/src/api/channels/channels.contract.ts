/**
 * What the channels module lets the browser and other modules' schemas see: its schemas, the types
 * they infer, its port and its rules. Nothing here reaches the database; another module's schemas,
 * types and routes import this file rather than `index.ts`, so the browser's typecheck never meets
 * a decorated entity.
 */
export {
    channelFaceInput,
    channelList,
    channelMembers,
    channelPage,
    channelPageQuery,
    channelPost,
    channelPostInput,
    channelPrivacy,
    channelRole,
    channelRoleInput,
    channelSummary,
    pollView,
    sentFile,
    voteInput
} from './channels.schema.ts';
export { type ChannelPort, type ChannelPost, type ChannelSummary } from './channels.types.ts';
export { channelsRoutes } from './channels.routes.ts';
export {
    CHANNEL_BIO_MOST,
    CHANNEL_NAME_LEAST,
    CHANNEL_NAME_MOST,
    CHANNEL_PAGE,
    CHANNEL_POST_KINDS,
    CHANNEL_PRIVACY,
    CHANNEL_ROLES,
    CHANNEL_TEXT_MOST,
    type ChannelPostKind,
    type ChannelPrivacy,
    type ChannelRole,
    type Poll,
    POLL_ANSWER_MOST,
    POLL_ANSWERS_LEAST,
    POLL_ANSWERS_MOST,
    POLL_QUESTION_MOST,
    pollOf,
    speaks
} from './channels.rules.ts';
