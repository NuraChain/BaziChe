import type { SupportPort } from './api/support/support.types.ts';
import type {
    AdminCheckClosed,
    AdminChecks,
    AdminPeople,
    AdminPerson,
    AdminMatches,
    AdminLive,
    AdminNotice,
    AdminSeasons,
    AdminOverview,
    AdminPlay,
    AdminShop,
    AdminMarkets,
    AdminMinterAsked,
    AdminMinters,
    AdminShopMoney,
    AdminShopOrders,
    AdminInvites,
    AdminTables,
    AdminReport,
    AdminReports,
    AdminVault,
    MatchWatch,
    MatchProof,
    WatchableTables,
    MatchView,
    StaffList,
    StaffLog
} from './schemas.ts';
import type { PartyPort, TablePort } from './api/tables/tables.types.ts';
import type { CataloguePort, Leaderboard, LeaderboardWindow } from './api/games/games.types.ts';
import type { InvitePort } from './api/invites/invites.types.ts';
import type { MarketPort } from './api/markets/markets.types.ts';
import type { DonatePort } from './api/donations/donations.types.ts';
import type { VaultPort } from './api/vault/vault.types.ts';
import type { ShopPort } from './api/shop/shop.types.ts';
import type { CallPort } from './api/calls/calls.types.ts';
import type { ChatPort } from './api/chat/chat.types.ts';
import type { ChannelPort } from './api/channels/channels.types.ts';
import type { GroupPort } from './api/groups/groups.types.ts';
import type { ChainPort } from './api/profile/profile.types.ts';
import type {
    AchievementLadder, MatchHistory,
    PersonRecord
} from './api/profile/profile.types.ts';
import type { SocialPort } from './api/friends/friends.types.ts';
import type { NotifyPort } from './api/notifications/notifications.types.ts';
import type {
    DevicePort
} from './api/devices/devices.types.ts';
import type { IdentityPort } from './api/auth/auth.types.ts';
import type { MetaPort } from './api/meta/meta.types.ts';
import type { MatchPlay } from './engines/engines.schema.ts';
import type { WalletCall } from './core/lib/wire.ts';
import type { Infer } from '@azerothjs/schema';
import type { AdminSystem, AdminSystemPlayer, AdminSystemPlayers, adminSystemGames, adminSystemPlayersQuery, adminSystemRetire, adminSystemSettings, adminSystemSwitch } from './schemas.ts';
import type { AdminRate, adminRateInput, adminMinterInput, adminMinterSentInput, adminCheckClose, adminChecksQuery, adminClearInput, adminGameInput, adminLiftInput, adminNoticeEnd, adminNoticeInput, adminSeasonStart, adminMatchesQuery, adminLiveQuery, adminTablesQuery, adminNoteInput, adminPeopleQuery, adminReportsQuery, adminReviewInput, adminGiveInput, adminTakeInput, adminShopFeatureInput, adminShopItemInput, adminShopRepriceInput, adminShopOrdersQuery, adminShopRefundInput, adminSignOutInput, adminMinorInput, adminSuspendInput, adminVoidInput, adminCloseInput, matchEvent, staffInput, staffLogQuery } from './schemas.ts';

/**
 * A game in progress.
 *
 * The verbs a player has never name a destination: a move names a
 * token, the server computes where it lands from the die it drew itself, and there is no field
 * anywhere on the way in that carries a dice value. Everything else here is a read.
 *
 * `view` and `since` answer null for somebody who is not playing this game, which the route turns
 * into the same 404 a game that never existed gets - a match belonging to other people is not
 * refused differently from one that is not there.
 */
export type Applied = 'now' | 'already' | 'stale';

export type MatchEventLog = Infer<typeof matchEvent>;

export interface MatchPort
{
    view(me: string, matchId: string): Promise<MatchView | null>;

    /** Everything after `rev`, for a client that missed a doorbell. */
    since(me: string, matchId: string, rev: number): Promise<{ match: MatchView; events: MatchEventLog[] } | null>;

    /** Deals the board. Refuses a table with an empty chair or anybody not ready. */
    start(me: string, tableId: string): Promise<MatchView>;

    /**
     * One route for every game's verbs, because the authorisation, the idempotency key and the
     * revision check are identical whatever is being asked for.
     *
     * `/roll` and `/move` were ludo's, and three more games would have been nine more routes over
     * one body of shared work. The play is a per-game shape declared in `schemas.ts`, and the
     * engine is what reads it - a play addressed to a game this server does not run, or one that
     * does not add up, is refused the same way, because both mean the same to whoever sent it.
     */
    play(me: string, matchId: string, input: { key: string; rev: number; play: MatchPlay }): Promise<{ match: MatchView; applied: Applied; actionRev?: number; events: MatchEventLog[] }>;

    /** Gives up. A decision, so a real loss. */
    resign(me: string, matchId: string, input: { key: string; rev?: number }): Promise<{ match: MatchView; applied: Applied; actionRev?: number; events: MatchEventLog[] }>;

    /**
     * This reader's finished games, newest first, by keyset.
     *
     * Deliberately only their OWN. A profile shows somebody's record - what they have played and
     * won in aggregate - because that is what a profile has always shown; a list of every game
     * somebody sat at, with who else was there and when, is a description of their week. The
     * social graph is already the thing E2EE cannot hide, and this would be a second copy of it
     * anybody could read.
     */
    history(me: string, cursor: string | null): Promise<MatchHistory>;

    /** A person's record and their standing against every achievement. */
    record(handle: string): Promise<PersonRecord | null>;
    ladder(handle: string, game: string | null, family: string): Promise<AchievementLadder | null>;

    /** The best ratings at one game, among people who have played enough games to have one. */
    /** `after` is the last rank already shown, so a page continues the numbering rather than restarting. */
    leaderboard(game: string, window: LeaderboardWindow, after?: number): Promise<Leaderboard>;

    watch(me: string, matchId: string, rev: number | null): Promise<MatchWatch | null>;

    proof(me: string, matchId: string): Promise<MatchProof | null>;

    /** Public tables with a game running on them, for somebody looking for one to watch. */
    watchable(me: string, game: string | null): Promise<WatchableTables>;
}

export interface AdminPort
{
    vault(me: string): Promise<AdminVault | null>;

    fee(me: string, feeBps: number): Promise<WalletCall | null>;

    /** The part of each seat's fee its inviter is paid, as a call for the owner's wallet to send. */
    share(me: string, shareBps: number): Promise<WalletCall | null>;

    gameFee(me: string, game: string, feeBps: number): Promise<WalletCall | null>;

    referee(me: string, address: string): Promise<WalletCall | null>;

    ceiling(me: string, amount: string): Promise<WalletCall | null>;

    fees(me: string, amount: string): Promise<WalletCall | null>;

    pause(me: string, paused: boolean): Promise<WalletCall | null>;

    staff(me: string): Promise<StaffList | null>;

    setStaff(me: string, input: Infer<typeof staffInput>): Promise<StaffList | null>;

    log(me: string, query: Infer<typeof staffLogQuery>): Promise<StaffLog | null>;

    people(me: string, query: Infer<typeof adminPeopleQuery>): Promise<AdminPeople | null>;

    person(me: string, handle: string): Promise<AdminPerson | null>;

    history(me: string, handle: string, cursor: string | null): Promise<StaffLog | null>;

    note(me: string, handle: string, input: Infer<typeof adminNoteInput>): Promise<AdminPerson | null>;

    suspend(me: string, handle: string, input: Infer<typeof adminSuspendInput>): Promise<AdminPerson | null>;

    lift(me: string, handle: string, input: Infer<typeof adminLiftInput>): Promise<AdminPerson | null>;

    clear(me: string, handle: string, input: Infer<typeof adminClearInput>): Promise<AdminPerson | null>;

    signOut(me: string, handle: string, input: Infer<typeof adminSignOutInput>): Promise<AdminPerson | null>;

    minor(me: string, handle: string, input: Infer<typeof adminMinorInput>): Promise<AdminPerson | null>;

    reports(me: string, query: Infer<typeof adminReportsQuery>): Promise<AdminReports | null>;

    reportsWaiting(me: string): Promise<{ count: number } | null>;

    report(me: string, id: string): Promise<AdminReport | null>;

    /** The file of the voice message a report disclosed, for whoever's role opens the reports. */
    reportVoice(me: string, id: string): Promise<Uint8Array | null>;

    /** The photo, video or file a report disclosed, for whoever's role opens the reports. */
    reportFile(me: string, id: string): Promise<Uint8Array | null>;

    review(me: string, id: string, input: Infer<typeof adminReviewInput>): Promise<AdminReport | null>;

    play(me: string): Promise<AdminPlay | null>;

    switchGame(me: string, game: string, input: Infer<typeof adminGameInput>): Promise<AdminPlay | null>;

    liveMatches(me: string, query: Infer<typeof adminMatchesQuery>): Promise<AdminMatches | null>;

    waitingTables(me: string, query: Infer<typeof adminTablesQuery>): Promise<AdminTables | null>;

    voidMatch(me: string, id: string, input: Infer<typeof adminVoidInput>): Promise<AdminPlay | null>;

    closeTable(me: string, id: string, input: Infer<typeof adminCloseInput>): Promise<AdminPlay | null>;

    overview(me: string): Promise<AdminOverview | null>;

    /** What NuraChain and the database disagree about, newest first, fifty a page, for a role that opens Money. */
    checks(me: string, query: Infer<typeof adminChecksQuery>): Promise<AdminChecks | null>;

    /** A disagreement closed by somebody whose role opens Money, with their reason. */
    closeCheck(me: string, id: string, input: Infer<typeof adminCheckClose>): Promise<AdminCheckClosed | null>;

    live(me: string, query: Infer<typeof adminLiveQuery>): Promise<AdminLive | null>;

    notice(me: string): Promise<AdminNotice | null>;

    stakeRate(me: string): Promise<AdminRate | null>;

    setStakeRate(me: string, input: Infer<typeof adminRateInput>): Promise<AdminRate | null>;

    putNotice(me: string, input: Infer<typeof adminNoticeInput>): Promise<AdminNotice | null>;

    endNotice(me: string, input: Infer<typeof adminNoticeEnd>): Promise<AdminNotice | null>;

    seasons(me: string): Promise<AdminSeasons | null>;

    /** Starts the next 45-day season and pulls every rating halfway home; refused while one runs. */
    startSeason(me: string, input: Infer<typeof adminSeasonStart>): Promise<AdminSeasons | null>;

    shop(me: string): Promise<AdminShop | null>;

    shopItem(me: string, id: string, input: Infer<typeof adminShopItemInput>): Promise<AdminShop | null>;

    shopFeature(me: string, input: Infer<typeof adminShopFeatureInput>): Promise<AdminShop | null>;

    /** Every price in the shop moved by one percentage; null to anybody who may not run the shop. */
    shopReprice(me: string, input: Infer<typeof adminShopRepriceInput>): Promise<AdminShop | null>;

    shopOrders(me: string, query: Infer<typeof adminShopOrdersQuery>): Promise<AdminShopOrders | null>;

    /** A look given to somebody the reader outranks, by a role that opens the shop, answered with the person as they now read. */
    giveLook(me: string, handle: string, input: Infer<typeof adminGiveInput>): Promise<AdminPerson | null>;

    /** A look the staff gave taken back, by the same rule. */
    takeLook(me: string, handle: string, item: string, input: Infer<typeof adminTakeInput>): Promise<AdminPerson | null>;

    /** The shop's books and roles as the reader's wallet holds them, for a role that opens Money. */
    shopMoney(me: string): Promise<AdminShopMoney | null>;

    /** Revenue to the owner's own wallet, composed for it and asked of the shop first: the owner's alone, as each call below is. */
    shopWithdraw(me: string, amount: string): Promise<WalletCall | null>;

    shopShare(me: string, bps: number): Promise<WalletCall | null>;

    shopSeller(me: string, address: string): Promise<WalletCall | null>;

    /** Who operates the markets, for the money page; null to anybody who may not see money. */
    marketsMoney(me: string): Promise<AdminMarkets | null>;

    /** The owner's `setOperator`, composed for their wallet; null to anybody who may not move money. */
    marketsOperator(me: string, address: string): Promise<WalletCall | null>;

    /** Who may mint the NFTs, and the changes asked of it, for the money page; null to anybody who may not see money. */
    minters(me: string): Promise<AdminMinters | null>;

    /** The owner's grant of the minter's role on a contract, composed for their wallet; null to anybody who may not move money and for a contract that is not one of the worker's. */
    minterGrant(me: string, contract: string, input: Infer<typeof adminMinterInput>): Promise<AdminMinterAsked | null>;

    minterRevoke(me: string, contract: string, input: Infer<typeof adminMinterInput>): Promise<AdminMinterAsked | null>;

    /** The transaction the owner's wallet sent for a change it was asked for; null for a change that is not there or not theirs. */
    minterSent(me: string, change: string, input: Infer<typeof adminMinterSentInput>): Promise<AdminMinters | null>;

    shopPause(me: string, paused: boolean): Promise<WalletCall | null>;

    /** A paid order's price asked back of NuraChain for its payer, written to the log as the request it is. */
    shopRefund(me: string, order: string, input: Infer<typeof adminShopRefundInput>): Promise<WalletCall | null>;

    /** Inviting friends at a glance, for a role that opens Invites, as every call below is. */
    invites(me: string): Promise<AdminInvites | null>;

    /** System players for a role holding `system`: the setting, the figures and the pool. */
    system(me: string): Promise<AdminSystem | null>;

    systemPlayers(me: string, query: Infer<typeof adminSystemPlayersQuery>): Promise<AdminSystemPlayers | null>;

    /** The owner's alone (`wallet`), each a staff action: the switch, the games, and the wait, skill and cap. */
    switchSystem(me: string, input: Infer<typeof adminSystemSwitch>): Promise<AdminSystem | null>;

    setSystemGames(me: string, input: Infer<typeof adminSystemGames>): Promise<AdminSystem | null>;

    setSystemSettings(me: string, input: Infer<typeof adminSystemSettings>): Promise<AdminSystem | null>;

    /** Never seats this system player again (`system`). */
    retireSystemPlayer(me: string, handle: string, input: Infer<typeof adminSystemRetire>): Promise<AdminSystemPlayer | null>;
}

/** Every port the API declaration may reach. One member per domain. */
export interface Ports
{
    support: SupportPort;
    meta: MetaPort;
    catalogue: CataloguePort;
    identity: IdentityPort;
    social: SocialPort;
    group: GroupPort;
    channels: ChannelPort;
    table: TablePort;
    party: PartyPort;
    calls: CallPort;
    match: MatchPort;
    notify: NotifyPort;
    device: DevicePort;
    chat: ChatPort;
    chain: ChainPort;
    vault: VaultPort;
    invites: InvitePort;
    shop: ShopPort;
    donate: DonatePort;
    markets: MarketPort;
    admin: AdminPort;
}
