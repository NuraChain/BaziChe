/**
 * The backend's contract with the frontend: the ONE file under backend/src the application may import.
 *
 * Everything here is either a type or a pure value (constants, schema-derived helpers, the game engines
 * the browser runs itself). Nothing that touches the database, the network or Node belongs here, because
 * the browser bundle reaches through this file.
 */

export type { Api } from './api.ts';

// core/chain/vault
export { STAKE_FIELDS, commitOf, stakeDigest, stakeDomain } from './core/chain/vault.ts';

// core/db/wallet-fixtures
export { WALLET_FIXTURES } from './core/db/wallet-fixtures.ts';

// core/lib/crypto
export { hmacSha256, keccak } from './core/lib/crypto.ts';

// core/lib/naming
export { normalizeName } from './core/lib/naming.ts';

// core/ops/measures
export { ALERT_ABILITY, MOVES, QUEUES, REFUSALS as OPS_REFUSALS, WORKERS } from './core/ops/measures.ts';
export type { AlertKind, Queue, Worker } from './core/ops/measures.ts';

// core/realtime/frames
export { FRAME_FLOORS, SEE_MOST } from './core/realtime/frames.ts';
export type { ClientFrame, PresenceEntry, PresenceState, ServerFrame } from './core/realtime/frames.ts';

// domains/admin/refusals
export { STAFF_REFUSALS, isStaffRefusal } from './api/admin/admin.refusals.ts';
export type { StaffRefusal } from './api/admin/admin.refusals.ts';

// domains/admin/roles
export { ACTION_KINDS, GRANTED_ROLES, LIVE_PAGE, LOG_PAGE, NOTICE_HOURS, NOTICE_MAX, PEOPLE_LISTS, PEOPLE_PAGE, PLAY_PAGE, REPORTS_PAGE, REPORT_LISTS, SALE_HOURS, SEASON_NAME_MOST, SHOP_ORDERS_PAGE, STAFF_ROLES, SUSPEND_CATEGORIES, may, outranks as adminOutranks } from './api/admin/admin.roles.ts';
export type { Ability, ActionKind, ClearPart, GrantedRole, MatchList, MinterState, NoticeHours, PeopleList, ReportList, ReportOutcome, ReportStatus, SaleHours, StaffRole, StuckKind, SuspendCategory, SuspendDays } from './api/admin/admin.roles.ts';

// domains/call/refusals
export { CALL_REFUSALS } from './api/calls/calls.refusals.ts';
export type { CallRefusal } from './api/calls/calls.refusals.ts';

// domains/call/rules
export { CALL_ENDINGS, CALL_ROOM } from './api/calls/calls.rules.ts';
export type { CallEnding, CallKind } from './api/calls/calls.rules.ts';

// domains/channel/rules
export { CHANNEL_BIO_MOST, CHANNEL_NAME_LEAST, CHANNEL_NAME_MOST, CHANNEL_TEXT_MOST, POLL_ANSWERS_LEAST, POLL_ANSWERS_MOST, POLL_ANSWER_MOST, POLL_QUESTION_MOST } from './api/channels/channels.rules.ts';

// domains/chat/edits
export { EDIT_HOURS } from './api/chat/chat.edits.ts';

// domains/chat/envelope
export { PROTOCOL, epochCommitment, epochConfirmationText, fileAad, label, messageAad, recipientList, voiceAad } from './api/chat/chat.envelope.ts';
export type { MessageAad } from './api/chat/chat.envelope.ts';

// domains/chat/files
export { FILE_ALBUM_LEAST, FILE_ALBUM_MOST, FILE_CAPTION_MOST, FILE_MOST, FILE_NAME_MOST, FILE_PHOTO_MOST, FILE_PHOTO_SIDE, FILE_THUMB_MOST, albumMarkOf, sentFileOf } from './api/chat/chat.files.ts';
export type { AlbumMark, FileAs, FileRefusal, SentFile } from './api/chat/chat.files.ts';

// domains/chat/pages
export { MEDIA_PAGE, THREAD_MOST, THREAD_PAGE, threadSize } from './api/chat/chat.pages.ts';
export type { MediaKind } from './api/chat/chat.pages.ts';

// domains/chat/refusals
export { isMessageRefusal } from './api/chat/chat.refusals.ts';

// domains/chat/voice
export { VOICE_FILE_MOST, VOICE_MOST_MS, VOICE_WAVE_BARS } from './api/chat/chat.voice.ts';
export type { VoiceRefusal } from './api/chat/chat.voice.ts';

// domains/device/recovery
export { RECOVERY_PROTOCOL, recoveryChallenge } from './api/devices/devices.recovery.ts';

// domains/device/resource
export { deviceLine, namesDevice } from './api/devices/devices.resource.ts';

// domains/donate/refusals
export { isDonateRefusal } from './api/donations/donations.refusals.ts';

// domains/group/refusals
export { GROUP_REFUSALS } from './api/groups/groups.refusals.ts';
export type { GroupRefusal } from './api/groups/groups.refusals.ts';

// domains/group/roles
export { FACES, FIRST_MEMBERS_MOST, GROUP_LOG_PAGE, GROUP_REPORTS_PAGE, GROUP_RIGHTS, LINK_HOURS, LINK_USES, MEMBERS_PAGE, MUTE_HOURS, PINS_MOST, RANK, SWITCHES, SWITCH_DEFAULTS, mayIn, mayOn, outranks as groupOutranks } from './api/groups/groups.roles.ts';
export type { GroupAct, GroupEventKind, GroupRight, GroupRole, GroupSwitch, GroupSwitches } from './api/groups/groups.roles.ts';

// domains/identity/handle
export { checkHandle, handleFromAddress, normalizeHandle } from './api/profile/profile.handle.ts';
export type { HandleRefusal } from './api/profile/profile.handle.ts';

// domains/identity/signature
export { deviceText, signInText, verifySignature } from './api/auth/auth.signature.ts';

// domains/invite/policy
export { TOP_INVITERS, VISITOR_SHAPE, codeFrom } from './api/invites/invites.policy.ts';
export type { InviteFlag } from './api/invites/invites.policy.ts';

// domains/market/refusals
export { isMarketRefusal } from './api/markets/markets.refusals.ts';

// domains/match/backgammon/board
export { BAR, OFF, START as BACKGAMMON_START, allHome, facing, keyOf, pips } from './engines/backgammon/rules/board.ts';
export type { Hop, Side } from './engines/backgammon/rules/board.ts';

// domains/match/backgammon/cube
export { cubeLive } from './engines/backgammon/rules/cube.ts';

// domains/match/backgammon/engine
export { apply as backgammonApply, create as backgammonCreate, legalMoves as backgammonLegalMoves } from './engines/backgammon/rules/engine.ts';
export type { Die } from './engines/backgammon/rules/engine.ts';

// domains/match/backgammon/moves
export { canStep, diceOf, forcedDie, landing, longest, stage } from './engines/backgammon/rules/moves.ts';

// domains/match/backgammon/state
export type { BackgammonAction, BackgammonEvent, BackgammonState } from './engines/backgammon/rules/state.ts';

// domains/match/cards/cards
export { RANKS, SUITS, cardOf, rankOf, suitOf } from './engines/shared/cards.ts';
export type { Rank, Suit } from './engines/shared/cards.ts';

// domains/match/chess/board
export { EMPTY, START as CHESS_START, colourOf, fenOf, kindOf, nameOf, opponent, parseFen, pieceOf, squareNamed } from './engines/chess/rules/board.ts';
export type { Colour, Kind, Piece, Position, Promotion } from './engines/chess/rules/board.ts';

// domains/match/chess/moves
export { attacked, inCheck, kingOf, legalMoves as chessLegalMoves, play } from './engines/chess/rules/moves.ts';
export type { Move } from './engines/chess/rules/moves.ts';

// domains/match/chess/san
export { sanOf } from './engines/chess/rules/san.ts';

// domains/match/chess/state
export type { ChessState } from './engines/chess/rules/state.ts';

// domains/match/engine
export type { Draws, Engine, ForfeitReason, Moment, TableConfig } from './engines/shared/engine.ts';

// domains/match/engines/backgammon
export { backgammonEngine } from './engines/backgammon/backgammon.engine.ts';

// domains/match/engines/chess
export { chessEngine } from './engines/chess/chess.engine.ts';

// domains/match/engines/hokm
export { hokmEngine } from './engines/hokm/hokm.engine.ts';

// domains/match/engines/ludo
export { ludoEngine } from './engines/ludo/ludo.engine.ts';

// domains/match/engines/poker
export { pokerEngine } from './engines/poker/poker.engine.ts';

// domains/match/fair
export { OPENING, bytesOf, hexOf, seedOf, stakeDraws, stakeMatchId } from './engines/shared/fair.ts';

// domains/match/hokm/cards
export { legalCards, trickWinner, worthKeeping } from './engines/hokm/rules/cards.ts';

// domains/match/hokm/engine
export { apply as hokmApply, autoplay, create as hokmCreate, legalMoves as hokmLegalMoves } from './engines/hokm/rules/engine.ts';

// domains/match/hokm/scoring
export { dealerOf } from './engines/hokm/rules/scoring.ts';

// domains/match/hokm/state
export type { HokmEvent, HokmState } from './engines/hokm/rules/state.ts';

// domains/match/ludo/board
export { ENTRY, FINISHED, RING_CELLS, RING_STEPS, TOKENS_PER_PLAYER, YARD, cellAt, coloursFor, obstacle, ringIndex } from './engines/ludo/rules/board.ts';
export type { Cell, LudoColour, Walker } from './engines/ludo/rules/board.ts';

// domains/match/ludo/engine
export { apply as ludoApply, create as ludoCreate } from './engines/ludo/rules/engine.ts';

// domains/match/ludo/state
export type { EngineAction, GameEvent, LudoState } from './engines/ludo/rules/state.ts';

// domains/match/pauses
export { PAUSES } from './engines/shared/pauses.ts';

// domains/match/poker/betting
export { toCall } from './engines/poker/rules/betting.ts';

// domains/match/poker/engine
export { apply as pokerApply, create as pokerCreate, legalMoves as pokerLegalMoves } from './engines/poker/rules/engine.ts';

// domains/match/poker/evaluator
export { evaluate } from './engines/poker/rules/evaluator.ts';
export type { Category } from './engines/poker/rules/evaluator.ts';

// domains/match/poker/pots
export { leftOf, split, standing } from './engines/poker/rules/pots.ts';

// domains/match/poker/state
export { HANDS_PER_LEVEL, STACK } from './engines/poker/rules/state.ts';
export type { PokerAction, PokerState, Street } from './engines/poker/rules/state.ts';

// domains/match/refusals
export { REFUSALS as MATCH_REFUSALS, isRefusal } from './api/matches/matches.refusals.ts';

// domains/match/sides
export { partnerOf, sideOf, variantOf } from './engines/shared/sides.ts';

// domains/match/turns
export { WATCH_TAIL, nextMissForfeits, turnMs } from './engines/shared/turns.ts';

// domains/notify/notices
export { NOTICES, NOTICE_OF } from './api/notifications/notifications.notices.ts';
export type { Notice } from './api/notifications/notifications.notices.ts';

// domains/party/parties
export { createParties } from './api/tables/party/party.parties.ts';
export type { Parties, PartyWhy } from './api/tables/party/party.parties.ts';

// domains/party/registry
export { createRegistry } from './api/tables/party/party.registry.ts';

// domains/party/rules
export { INVITE_MS, PARTY_REFUSALS, isPartyRefusal } from './api/tables/party/party.rules.ts';

// domains/reconcile/kinds
export { CHECKS_PAGE, CHECK_LISTS } from './api/reconcile/reconcile.kinds.ts';
export type { CheckFamily, CheckKind, CheckList, CheckResolution } from './api/reconcile/reconcile.kinds.ts';

// domains/shop/catalogue
export { BUNDLES, CELEBRATION_SLOT, COLLECTION_BLURBS, COLLECTION_NAMES, FEATURED_FIRST, GAME_SLOTS, LEGENDARY_COLLECTIONS, LOOKS, PROFILE_SLOTS, SHOP_COLLECTIONS, SHOP_KINDS, SHOP_SLOTS, bundleOf, bundlePriceFor, isItemId, lookOf, tableSlotsOf } from './api/shop/shop.catalogue.ts';
export type { LookId, ShopCollection, ShopGame, ShopKind, ShopSlot } from './api/shop/shop.catalogue.ts';

// domains/shop/policy
export { OWNED_VIA, SHOP_ITEM_STATUSES } from './api/shop/shop.policy.ts';
export type { OrderState, OwnedVia, ShopItemStatus } from './api/shop/shop.policy.ts';

// domains/shop/refusals
export { isShopRefusal } from './api/shop/shop.refusals.ts';

// domains/shop/reprice
export { REPRICE_LEAST, REPRICE_MOST, isRepricePercent, movedBy, repriced } from './api/shop/shop.reprice.ts';

// domains/social/names
export { NAMES_MAX, PEOPLE_FOUND_MAX, SEARCH_FROM, searchNeedle } from './api/friends/friends.names.ts';

// domains/stake/policy
export { ESCROW_STATES, MAX_STAKE_NURA, MAX_STAKE_WEI, MIN_TABLE_STAKE_WEI, STAKE_LADDER, STAKE_STEP_WEI, cutOf, feeFor, potOf, shareOf } from './api/vault/vault.policy.ts';

// domains/support/rules
export { BODY_LIMIT, SUBJECT_LIMIT, SUPPORT_STATES } from './api/support/support.rules.ts';
export type { SupportStatus } from './api/support/support.rules.ts';

// domains/system/rules
export { POOL_LEAST, POOL_MOST, SKILLS, WAIT_LEAST, WAIT_MOST, isSkill } from './api/system/system.rules.ts';
export type { Skill } from './api/system/system.rules.ts';

// domains/table/clocks
export { CLOCK_DEFAULT, clockOf } from './api/tables/tables.clocks.ts';
export type { ClockId } from './api/tables/tables.clocks.ts';

// domains/table/quick
export { chairFor, quickOf, seatsByDefault } from './api/tables/tables.quick.ts';
export type { QuickAsk } from './api/tables/tables.quick.ts';

// domains/table/refusals
export { TABLE_REFUSALS, isTableRefusal } from './api/tables/tables.refusals.ts';
export type { TableRefusal } from './api/tables/tables.refusals.ts';

// domains/table/teams
export { guestChairs, teamsOf } from './api/tables/tables.teams.ts';
export type { Partners } from './api/tables/tables.teams.ts';

// domains/table/voices
export { scopeFor } from './api/tables/tables.voices.ts';
export type { VoiceScope } from './api/tables/tables.voices.ts';

// schemas

export type { WalletCall } from './core/lib/wire.ts';
export type { MatchLog, MatchPlay } from './engines/engines.schema.ts';

export type { ServerInfo } from './api/meta/meta.types.ts';

export type { Account, Challenge, SessionState } from './api/auth/auth.types.ts';

export type { ArchiveList, ConversationDevices, ConversationSigners, DeviceList, PeerDevice, PeerSigner, RecoveryState } from './api/devices/devices.types.ts';

export type { Attestation, Device } from './api/devices/devices.contract.ts';

export type { Notification, NotificationKind } from './api/notifications/notifications.types.ts';

export type { MuteSubject, PersonSummary, PersonView, Privacy, SocialGraph } from './api/friends/friends.types.ts';

export type { NftItem, NftPage } from './api/nfts/nfts.types.ts';

export type { AchievementFamily, AchievementLadder, AchievementRarity, AchievementSummary, AchievementTier, ChainCall, ChainFace, ChainPerson, ChainProfile, ChainProfileState, EarnedAchievement, MatchHistory, MatchHistoryEntry, PersonRecord, PlayerRecord, ProfileSponsorAsk, Progress } from './api/profile/profile.types.ts';

export type { GroupLinkFace, GroupLinks, GroupLog, GroupMembers, GroupPrivacy, GroupReport, GroupReports, GroupRequests, GroupSummary } from './api/groups/groups.types.ts';

export type { ChannelPost, ChannelSummary } from './api/channels/channels.types.ts';

export type { ChatMessage, ConversationSummary } from './api/chat/chat.types.ts';

export type { EpochState } from './api/chat/chat.contract.ts';

export type { CallHistory, CallView, CallsState, VoiceChatState } from './api/calls/calls.contract.ts';

export type { ShopBalance, ShopCollectionView, ShopEarnings, ShopOrderView, ShopOrders, ShopPurchase, ShopState } from './api/shop/shop.contract.ts';

export type { StakeTerms, VaultGame, VaultGames, VaultState } from './api/vault/vault.contract.ts';

export type { DonationPaying, DonationPlayers, DonationView, Donations, DonationsState } from './api/donations/donations.contract.ts';

export type { MarketChoice, MarketPaying, MarketPositionView, MarketPositions, MarketView, MarketsState } from './api/markets/markets.contract.ts';

export type { InviteBoard, InviteEarnings, InviteListed, InviteSummary, InvitedPeople } from './api/invites/invites.contract.ts';

export type { GameSummary, LeaderboardWindow, LiveCounts, SiteNotice } from './api/games/games.contract.ts';
export type { Standing } from './api/games/games.contract.ts';

export type { PartyInvite, PartyState, PartyView, TableLinkAudience, TableMoney, TableSeat, TableStatus, TableSummary } from './api/tables/tables.contract.ts';

export type { MatchProof, MatchView, MatchWatch, WatchableTables } from './api/matches/matches.contract.ts';

export type { AdminCheck, AdminChecks, AdminInvites, AdminLive, AdminMarkets, AdminMatches, AdminMinters, AdminNotice, AdminOverview, AdminPeople, AdminPerson, AdminPersonInvites, AdminPlay, AdminReport, AdminReports, AdminShop, AdminShopMoney, AdminShopOrders, AdminSystem, AdminSystemPlayer, AdminSystemPlayers, AdminTables, AdminVault, SeasonView, StaffList, StaffLog } from './api/admin/admin.contract.ts';
