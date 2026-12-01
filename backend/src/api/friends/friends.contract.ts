/**
 * What the friends module lets the browser and other modules' schemas see: its schemas, the types
 * they infer, its port and its rules. Nothing here reaches the database; another module's schemas,
 * types and routes import this file rather than `index.ts`, so the browser's typecheck never meets
 * a decorated entity.
 */
export {
    friendRequest,
    messageRefusal,
    mute,
    muteInput,
    muteSubject,
    namesQuery,
    peopleQuery,
    personList,
    personRef,
    personSummary,
    personView,
    privacy,
    privacyInput,
    relation,
    reportCategory,
    reportEntry,
    reportInput,
    reportList,
    reportResult,
    requestResult,
    socialGraph,
    suggestion,
    suggestionList
} from './friends.schema.ts';
export {
    type FriendRequest,
    type MuteSubject,
    type PersonSummary,
    type PersonView,
    type Privacy,
    type Relation,
    type SocialGraph,
    type SocialPort
} from './friends.types.ts';
export {
    folded,
    LETTERS_READ,
    LETTERS_TYPED,
    likeLiteral,
    NAMES_MAX,
    PEOPLE_FOUND_MAX,
    SEARCH_FROM,
    searchNeedle
} from './friends.names.ts';
export {
    clampPrivacy,
    mayDiscover,
    mayMessage,
    maySeeOnline,
    maySendRequest,
    type MessageRefusal,
    type Party,
    type RequestRefusal
} from './friends.policy.ts';
export { friendsRoutes } from './friends.routes.ts';
