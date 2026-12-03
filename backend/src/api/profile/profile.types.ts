import type { Infer } from '@azerothjs/schema';
import type { achievementTier, achievementRarity, earnedAchievement, playerRecord, progress, achievementFamily, achievementSummary, achievementLadder, personRecord, matchHistoryEntry, matchHistory, publicPerson } from './profile.schema.ts';
import type { NftPage } from '../nfts/nfts.contract.ts';

export type AchievementTier = Infer<typeof achievementTier>;

export type AchievementRarity = Infer<typeof achievementRarity>;

export type EarnedAchievement = Infer<typeof earnedAchievement>;

export type PlayerRecord = Infer<typeof playerRecord>;

export type Progress = Infer<typeof progress>;

export type AchievementFamily = Infer<typeof achievementFamily>;

export type AchievementSummary = Infer<typeof achievementSummary>;

export type AchievementLadder = Infer<typeof achievementLadder>;

export type PersonRecord = Infer<typeof personRecord>;

export type MatchHistoryEntry = Infer<typeof matchHistoryEntry>;

export type MatchHistory = Infer<typeof matchHistory>;

export type PublicPerson = Infer<typeof publicPerson>;

/**
 * What of the chain the profile still reads: the NFTs a person's wallet holds. The profile itself
 * (name, picture, bio, handle) is the server's alone and is never written to or read from a chain.
 */
export interface ChainPort
{
    nfts(userId: string, offset: number, limit: number): Promise<NftPage>;

    nftImage(userId: string, contract: string, tokenId: string): Promise<{ type: string; bytes: Uint8Array } | null>;
}
