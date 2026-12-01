import type { Infer } from '@azerothjs/schema';
import { adminVault, staffList, staffLog, adminShopMoney, adminMarkets, adminMinters, adminMinterAsked, adminPeople, adminReports, adminReport, adminPlay, adminOverview, adminInvites, adminPersonInvites, adminPerson, adminCheck, adminChecks, adminCheckClosed, adminRate, adminNotice, seasonView, adminSeasons, adminSystem, adminSystemPlayer, adminSystemPlayers, adminMatches, adminTables, adminShop, adminShopOrders, adminLive, type staffLogQuery, type staffInput, type adminVoidInput, type adminTakeInput, type adminTablesQuery, type adminSystemSwitch, type adminSystemSettings, type adminSystemRetire, type adminSystemPlayersQuery, type adminSystemGames, type adminSuspendInput, type adminSignOutInput, type adminShopRepriceInput, type adminShopRefundInput, type adminShopOrdersQuery, type adminShopItemInput, type adminShopFeatureInput, type adminSeasonStart, type adminReviewInput, type adminReportsQuery, type adminRateInput, type adminPeopleQuery, type adminNoticeInput, type adminNoticeEnd, type adminNoteInput, type adminMinterSentInput, type adminMinterInput, type adminMinorInput, type adminMatchesQuery, type adminLiveQuery, type adminLiftInput, type adminGiveInput, type adminGameInput, type adminCloseInput, type adminClearInput, type adminChecksQuery, type adminCheckClose } from './admin.schema.ts';
import type { WalletCall } from '../../core/lib/wire.ts';

export type AdminVault = Infer<typeof adminVault>;

export type StaffList = Infer<typeof staffList>;

export type StaffLog = Infer<typeof staffLog>;

export type AdminShopMoney = Infer<typeof adminShopMoney>;

export type AdminMarkets = Infer<typeof adminMarkets>;

export type AdminMinters = Infer<typeof adminMinters>;

export type AdminMinterAsked = Infer<typeof adminMinterAsked>;

export type AdminPeople = Infer<typeof adminPeople>;

export type AdminReports = Infer<typeof adminReports>;

export type AdminReport = Infer<typeof adminReport>;

export type AdminPlay = Infer<typeof adminPlay>;

export type AdminOverview = Infer<typeof adminOverview>;

export type AdminInvites = Infer<typeof adminInvites>;

export type AdminPersonInvites = Infer<typeof adminPersonInvites>;

export type AdminPerson = Infer<typeof adminPerson>;

export type AdminCheck = Infer<typeof adminCheck>;

export type AdminChecks = Infer<typeof adminChecks>;

export type AdminCheckClosed = Infer<typeof adminCheckClosed>;

export type AdminRate = Infer<typeof adminRate>;

export type AdminNotice = Infer<typeof adminNotice>;

export type SeasonView = Infer<typeof seasonView>;

export type AdminSeasons = Infer<typeof adminSeasons>;

export type AdminSystem = Infer<typeof adminSystem>;

export type AdminSystemPlayer = Infer<typeof adminSystemPlayer>;

export type AdminSystemPlayers = Infer<typeof adminSystemPlayers>;

export type AdminMatches = Infer<typeof adminMatches>;

export type AdminTables = Infer<typeof adminTables>;

export type AdminShop = Infer<typeof adminShop>;

export type AdminShopOrders = Infer<typeof adminShopOrders>;

export type AdminLive = Infer<typeof adminLive>;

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
