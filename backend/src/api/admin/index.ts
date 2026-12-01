/** Admin: the staff's tools, area by area. The module's public surface. */
import { Notice } from './entities/notice.entity.ts';
import { Season } from './entities/season.entity.ts';
import { StaffAction } from './entities/staff-action.entity.ts';
import { StaffMember } from './entities/staff-member.entity.ts';
import { Suspension } from './entities/suspension.entity.ts';

export * from './admin.contract.ts';
export { type AdminKit, type AdminPortDeps, createAdminPort } from './admin.port.ts';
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
export { createAdminInvitesPort } from './invites/invites.port.ts';
export { createInviteAdmin } from './invites/invites.service.ts';
export { createMarketsMoney } from './markets/markets.money.ts';
export { createAdminMarketsPort } from './markets/markets.port.ts';
export { createAdminMintersPort } from './minters/minters.port.ts';
export { createMintersAdmin, type Signer } from './minters/minters.service.ts';
export { createAdminNoticesPort } from './notices/notices.port.ts';
export { createSeasonService, runningSeason, type SeasonAsk, type SeasonWindow } from './notices/notices.seasons.ts';
export { createNoticeService, type NoticeAsk } from './notices/notices.service.ts';
export { agentOf } from './overview/overview.agent.ts';
export { type Call, createLiveService, type Online } from './overview/overview.live.ts';
export { createAdminOverviewPort } from './overview/overview.port.ts';
export { createAdminPeoplePort } from './people/people.port.ts';
export { createPeopleService, face, type PeopleAsk, type PersonRow } from './people/people.service.ts';
export { createAdminPlayPort } from './play/play.port.ts';
export { createPlayService, type Ended, type Shut, STAFF_OF, type Stuck, stuckKindOf } from './play/play.service.ts';
export { createAdminReportsPort } from './reports/reports.port.ts';
export { createReportsService } from './reports/reports.service.ts';
export { createShopMoney, MAX_SHARE_BPS } from './shop/shop.money.ts';
export { createAdminShopPort } from './shop/shop.port.ts';
export { createShopAdmin, type OrderFilters, type Owner, type ShopChange } from './shop/shop.service.ts';
export { createAdminStaffPort } from './staff/staff.port.ts';
export {
    type Actor,
    createStaffService,
    type Entry,
    type LogFilters,
    record,
    staffRefusal
} from './staff/staff.service.ts';
export { createAdminSystemPort } from './system/system.port.ts';
export { createAdminVaultPort } from './vault/vault.port.ts';
export { Notice, Season, StaffAction, StaffMember, Suspension };

/** The module's entities, for the data source. */
export const ADMIN_ENTITIES = [Notice, Season, StaffAction, StaffMember, Suspension];
