import { Achievement } from '../api/profile/entities/achievement.entity.ts';
import { Avatar } from '../api/profile/entities/avatar.entity.ts';
import { Block } from '../api/friends/entities/block.entity.ts';
import { ConversationEpoch } from '../api/chat/entities/conversation-epoch.entity.ts';
import { ConversationMember } from '../api/chat/entities/conversation-member.entity.ts';
import { ConversationPin } from '../api/chat/entities/conversation-pin.entity.ts';
import { Device } from '../api/devices/entities/device.entity.ts';
import { Discrepancy } from '../api/reconcile/entities/discrepancy.entity.ts';
import { Donation } from '../api/donations/entities/donation.entity.ts';
import { DonationsOff } from '../api/donations/entities/donations-off.entity.ts';
import { EquippedItem } from '../api/shop/entities/equipped-item.entity.ts';
import { EstablishedPlayer } from '../api/invites/entities/established-player.entity.ts';
import { EscrowSeat } from '../api/vault/entities/escrow-seat.entity.ts';
import { Escrow } from '../api/vault/entities/escrow.entity.ts';
import { EpochArchive } from '../api/chat/entities/epoch-archive.entity.ts';
import { EpochKey } from '../api/chat/entities/epoch-key.entity.ts';
import { Call } from '../api/calls/entities/call.entity.ts';
import { CallParticipant } from '../api/calls/entities/call-participant.entity.ts';
import { ChatFile } from '../api/chat/entities/chat-file.entity.ts';
import { NftToken } from '../api/nfts/entities/nft-token.entity.ts';
import { Channel } from '../api/channels/entities/channel.entity.ts';
import { ChannelMember } from '../api/channels/entities/channel-member.entity.ts';
import { ChannelPost } from '../api/channels/entities/channel-post.entity.ts';
import { ChannelVote } from '../api/channels/entities/channel-vote.entity.ts';
import { Conversation } from '../api/chat/entities/conversation.entity.ts';
import { FriendRequest } from '../api/friends/entities/friend-request.entity.ts';
import { Friendship } from '../api/friends/entities/friendship.entity.ts';
import { PlayerStats } from '../api/matches/entities/player-stats.entity.ts';
import { GameRule } from '../api/games/entities/game-rule.entity.ts';
import { GroupBan } from '../api/groups/entities/group-ban.entity.ts';
import { GroupEvent } from '../api/groups/entities/group-event.entity.ts';
import { GroupInvite } from '../api/groups/entities/group-invite.entity.ts';
import { GroupMember } from '../api/groups/entities/group-member.entity.ts';
import { GroupMute } from '../api/groups/entities/group-mute.entity.ts';
import { GroupReport } from '../api/groups/entities/group-report.entity.ts';
import { GroupRequest } from '../api/groups/entities/group-request.entity.ts';
import { Group } from '../api/groups/entities/group.entity.ts';
import { Game } from '../api/games/entities/game.entity.ts';
import { InviteBoardOff } from '../api/invites/entities/invite-board-off.entity.ts';
import { InviteCode } from '../api/invites/entities/invite-code.entity.ts';
import { InviteVisit } from '../api/invites/entities/invite-visit.entity.ts';
import { MarketDisclosure } from '../api/markets/entities/market-disclosure.entity.ts';
import { MarketPosition } from '../api/markets/entities/market-position.entity.ts';
import { Market } from '../api/markets/entities/market.entity.ts';
import { MatchAction } from '../api/matches/entities/match-action.entity.ts';
import { MatchPlayer } from '../api/matches/entities/match-player.entity.ts';
import { Match } from '../api/matches/entities/match.entity.ts';
import { Message } from '../api/chat/entities/message.entity.ts';
import { MinterChange } from '../api/nfts/entities/minter-change.entity.ts';
import { QuickTable } from '../api/tables/entities/quick-table.entity.ts';
import { TableRemoval } from '../api/tables/entities/table-removal.entity.ts';
import { TableSeat } from '../api/tables/entities/table-seat.entity.ts';
import { Table } from '../api/tables/entities/table.entity.ts';
import { Mute } from '../api/friends/entities/mute.entity.ts';
import { Notice } from '../api/admin/entities/notice.entity.ts';
import { Setting } from '../core/db/entities/setting.entity.ts';
import { Notification } from '../api/notifications/entities/notification.entity.ts';
import { OwnedItem } from '../api/shop/entities/owned-item.entity.ts';
import { PaidAccount } from '../api/vault/entities/paid-account.entity.ts';
import { ProfileSponsorship } from '../api/profile/entities/profile-sponsorship.entity.ts';
import { PushSubscription } from '../api/notifications/entities/push-subscription.entity.ts';
import { RecoveryNonce } from '../api/devices/entities/recovery-nonce.entity.ts';
import { RecoveryVault } from '../api/devices/entities/recovery-vault.entity.ts';
import { Referral } from '../api/invites/entities/referral.entity.ts';
import { SupportTicket } from '../api/support/entities/support-ticket.entity.ts';
import { SupportMessage } from '../api/support/entities/support-message.entity.ts';
import { Report } from '../api/friends/entities/report.entity.ts';
import { Season } from '../api/admin/entities/season.entity.ts';
import { Session } from '../api/auth/entities/session.entity.ts';
import { ShopCollection } from '../api/shop/entities/shop-collection.entity.ts';
import { ShopItem } from '../api/shop/entities/shop-item.entity.ts';
import { ShopOrder } from '../api/shop/entities/shop-order.entity.ts';
import { SiweNonce } from '../api/auth/entities/siwe-nonce.entity.ts';
import { StaffAction } from '../api/admin/entities/staff-action.entity.ts';
import { StaffMember } from '../api/admin/entities/staff-member.entity.ts';
import { StakeConsent } from '../api/vault/entities/stake-consent.entity.ts';
import { Suspension } from '../api/admin/entities/suspension.entity.ts';
import { SystemPlayer } from '../api/system/entities/system-player.entity.ts';
import { TableStake } from '../api/tables/entities/table-stake.entity.ts';
import { User } from '../api/auth/entities/user.entity.ts';
import { UserAchievement } from '../api/profile/entities/user-achievement.entity.ts';
import { VoiceNote } from '../api/chat/entities/voice-note.entity.ts';
import { VoicePlay } from '../api/chat/entities/voice-play.entity.ts';
import { Wallet } from '../api/auth/entities/wallet.entity.ts';

export {
    Achievement, Avatar, Block, Call, CallParticipant, Channel, ChannelMember, ChannelPost, ChannelVote, ChatFile, Conversation, ConversationEpoch, ConversationMember, ConversationPin, Device, Discrepancy, Donation, DonationsOff, EpochKey, EquippedItem, Escrow, EscrowSeat, EstablishedPlayer,
    EpochArchive, FriendRequest, Friendship,
    Game, GameRule, Group, GroupBan, GroupEvent, GroupInvite, GroupMember, GroupMute, GroupReport, GroupRequest, InviteBoardOff, InviteCode, InviteVisit, Market, MarketDisclosure, MarketPosition, Match, MatchAction, MatchPlayer, Message, MinterChange, Mute,
    NftToken, Notice, Notification, OwnedItem, PaidAccount, PlayerStats, ProfileSponsorship, PushSubscription,
    QuickTable, RecoveryNonce, RecoveryVault, Referral, Report, SupportTicket, SupportMessage, Season, Session, Setting, ShopCollection, ShopItem, ShopOrder, SiweNonce, StaffAction, StaffMember, StakeConsent, Suspension, SystemPlayer, Table, TableRemoval, TableSeat, TableStake, User,
    UserAchievement, VoiceNote, VoicePlay, Wallet
};

/**
 * Every entity, listed explicitly.
 *
 * Not a glob: TypeORM resolves glob patterns against `process.cwd()`, not against the file that
 * declares them, so a pattern that works under `npm run` yields nothing from anywhere else and
 * quietly resurrects the compiled remains of a deleted entity. Listing them also means a rename
 * fails `azeroth check` instead of failing at first query.
 *
 * The element type is TypeORM's own: a decorated class is a `Function` to it.
 */
export const entities: Function[] = [
    Game, GameRule, Achievement,
    User, Avatar, Wallet, Session, SiweNonce, Device, ProfileSponsorship,
    Friendship, FriendRequest, Block, Mute, Report, SupportTicket, SupportMessage,
    Conversation, ConversationMember, VoiceNote, ChatFile, Message, VoicePlay, ConversationPin, ConversationEpoch, EpochKey, EpochArchive,
    RecoveryVault, RecoveryNonce, InviteCode, InviteVisit, InviteBoardOff, Referral, EstablishedPlayer,
    Group, GroupMember, GroupBan, GroupMute, GroupInvite, GroupRequest, GroupEvent, GroupReport,
    Channel, ChannelMember, ChannelPost, ChannelVote,
    Call, CallParticipant,
    Table, TableSeat, TableRemoval, QuickTable,
    Match, MatchPlayer, MatchAction, PlayerStats, UserAchievement,
    Notification, PushSubscription,
    PaidAccount, TableStake, StakeConsent, Escrow, EscrowSeat,
    StaffMember, StaffAction, Suspension, Notice, Season, Setting,
    ShopItem, ShopCollection, ShopOrder, OwnedItem, EquippedItem, NftToken, MinterChange,
    Donation, DonationsOff,
    Market, MarketPosition, MarketDisclosure,
    Discrepancy,
    SystemPlayer
];
