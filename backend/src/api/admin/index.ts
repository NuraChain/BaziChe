/** Admin: the staff's tools, area by area. The module's public surface. */
import { Notice } from './entities/notice.entity.ts';
import { Season } from './entities/season.entity.ts';
import { StaffAction } from './entities/staff-action.entity.ts';
import { StaffMember } from './entities/staff-member.entity.ts';
import { Suspension } from './entities/suspension.entity.ts';

export * from './admin.contract.ts';
export { agentOf } from './admin.agent.ts';
export { createInviteAdmin } from './admin.invites.ts';
export { type Call, createLiveService, type Online } from './admin.live.ts';
export { createMarketsMoney } from './admin.markets-money.ts';
export { createMintersAdmin, type Signer } from './admin.minters.ts';
export { createNoticeService, type NoticeAsk } from './admin.notice.ts';
export { createPeopleService, face, type PeopleAsk, type PersonRow } from './admin.people.ts';
export { createPlayService, type Ended, type Shut, STAFF_OF, type Stuck, stuckKindOf } from './admin.play.ts';
export { type AdminPortDeps, createAdminPort } from './admin.port.ts';
export { createReportsService } from './admin.reports.ts';
export {
    ABILITIES,
    type Ability,
    type AbleTo,
    ACTION_KINDS,
    type ActionKind,
    CLEAR_PARTS,
    type ClearPart,
    GRANTED_ROLES,
    type GrantedRole,
    INVITE_DAYS,
    INVITE_TOP,
    LIVE_PAGE,
    LOG_PAGE,
    MATCH_LISTS,
    type MatchList,
    may,
    MINTER_CHANGES_PAGE,
    MINTER_CONTRACT_STATES,
    MINTER_OPERATIONS,
    MINTER_STATES,
    type MinterContractState,
    type MinterOperation,
    type MinterState,
    NOTICE_HOURS,
    NOTICE_MAX,
    type NoticeHours,
    outranks,
    OWNER_WALLET,
    ownersOf,
    PEOPLE_LISTS,
    PEOPLE_PAGE,
    type PeopleList,
    PLAY_PAGE,
    RATING_HOME,
    REPORT_LISTS,
    REPORT_OUTCOMES,
    REPORT_STATUSES,
    type ReportList,
    type ReportOutcome,
    REPORTS_PAGE,
    type ReportStatus,
    SALE_HOURS,
    type SaleHours,
    SEASON_DAYS,
    SEASON_KEEPS,
    SEASON_NAME_MOST,
    SHOP_ORDERS_PAGE,
    shownOwnersOf,
    STAFF_ROLES,
    type StaffActor,
    type StaffRole,
    STUCK_KINDS,
    type StuckKind,
    SUSPEND_CATEGORIES,
    SUSPEND_DAYS,
    type SuspendCategory,
    type SuspendDays
} from './admin.roles.ts';
export { adminRoutes } from './admin.routes.ts';
export { createSeasonService, runningSeason, type SeasonAsk, type SeasonWindow } from './admin.seasons.ts';
export { createShopMoney, MAX_SHARE_BPS } from './admin.shop-money.ts';
export { createShopAdmin, type OrderFilters, type Owner, type ShopChange } from './admin.shop.ts';
export {
    type Actor,
    createStaffService,
    type Entry,
    type LogFilters,
    record,
    staffRefusal
} from './admin.staff.ts';
export { Notice, Season, StaffAction, StaffMember, Suspension };

/** The module's entities, for the data source. */
export const ADMIN_ENTITIES = [Notice, Season, StaffAction, StaffMember, Suspension];
