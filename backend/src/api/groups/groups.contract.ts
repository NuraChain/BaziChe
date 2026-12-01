/**
 * What the groups module lets the browser and other modules' schemas see: its schemas, the types
 * they infer, its port and its rules. Nothing here reaches the database; another module's schemas,
 * types and routes import this file rather than `index.ts`, so the browser's typecheck never meets
 * a decorated entity.
 */
export {
    groupAddable,
    groupAnswerInput,
    groupBanned,
    groupCreateInput,
    groupEditInput,
    groupLink,
    groupLinkFace,
    groupLinkInput,
    groupLinks,
    groupList,
    groupLog,
    groupLogRow,
    groupMember,
    groupMembers,
    groupMembersQuery,
    groupMuted,
    groupMuteInput,
    groupPrivacy,
    groupReport,
    groupReportCloseInput,
    groupReports,
    groupReportSaid,
    groupReportsQuery,
    groupRequests,
    groupRight,
    groupRole,
    groupRoleInput,
    groupSummary,
    groupSwitches,
    groupSwitchesInput
} from './groups.schema.ts';
export {
    type GroupLinkFace,
    type GroupLinks,
    type GroupLog,
    type GroupMembers,
    type GroupPort,
    type GroupPrivacy,
    type GroupReport,
    type GroupReports,
    type GroupRequests,
    type GroupRole,
    type GroupSummary,
    type GroupSwitchesWire
} from './groups.types.ts';
export { GROUP_REFUSALS, type GroupRefusal } from './groups.refusals.ts';
export { saidOf } from './groups.reports.ts';
export {
    FACES,
    FIRST_MEMBERS_MOST,
    GROUP_ACTS,
    GROUP_EVENTS,
    GROUP_LOG_PAGE,
    GROUP_REPORT_STATES,
    GROUP_REPORTS_PAGE,
    GROUP_RIGHTS,
    GROUP_ROLES,
    type GroupAct,
    type GroupEventKind,
    type GroupReportState,
    type GroupRight,
    type GroupStanding,
    type GroupSwitch,
    type GroupSwitches,
    LINK_HOURS,
    LINK_TOKEN,
    LINK_USES,
    mayIn,
    mayOn,
    MEMBERS_PAGE,
    MUTE_HOURS,
    outranks,
    PINS_MOST,
    RANK,
    SWITCH_COLUMNS,
    SWITCH_DEFAULTS,
    SWITCHES
} from './groups.roles.ts';
export { groupsRoutes } from './groups.routes.ts';
export { candidatesFor, checkSlug, SLUG_MAX, slugFromName, type SlugRefusal } from './groups.slug.ts';
