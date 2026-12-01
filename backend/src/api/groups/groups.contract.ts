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
