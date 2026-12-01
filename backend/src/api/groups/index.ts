/** Groups: group chats, their members, roles, links and reports. The module's public surface. */
import { GroupBan } from './entities/group-ban.entity.ts';
import { GroupEvent } from './entities/group-event.entity.ts';
import { GroupInvite } from './entities/group-invite.entity.ts';
import { GroupMember } from './entities/group-member.entity.ts';
import { GroupMute } from './entities/group-mute.entity.ts';
import { GroupReport } from './entities/group-report.entity.ts';
import { GroupRequest } from './entities/group-request.entity.ts';
import { Group } from './entities/group.entity.ts';

export * from './groups.contract.ts';
export { createGroupPort, type GroupPortDeps } from './groups.port.ts';
export { saidOf } from './groups.reports.ts';
export { groupsRoutes } from './groups.routes.ts';
export {
    type Changed,
    createGroupService,
    type EventRow,
    type GroupRow,
    type GroupService,
    type LinkRow,
    type LinkState,
    type MemberRow,
    refused,
    type ReportCopyRow,
    switchesOf
} from './groups.service.ts';
export { candidatesFor, checkSlug, SLUG_MAX, slugFromName, type SlugRefusal } from './groups.slug.ts';
export { GroupBan, GroupEvent, GroupInvite, GroupMember, GroupMute, GroupReport, GroupRequest, Group };

/** The module's entities, for the data source. */
export const GROUPS_ENTITIES = [GroupBan, GroupEvent, GroupInvite, GroupMember, GroupMute, GroupReport, GroupRequest, Group];
