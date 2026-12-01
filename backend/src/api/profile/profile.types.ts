import type { Infer } from '@azerothjs/schema';
import type { achievementTier, achievementRarity, earnedAchievement, playerRecord, progress, achievementFamily, achievementSummary, achievementLadder, personRecord, matchHistoryEntry, matchHistory, profileSponsorAsk, chainProfileState, chainProfile, chainPerson, chainFace, chainCall, publicPerson } from './profile.schema.ts';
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

export type ChainProfile = Infer<typeof chainProfile>;

export type ChainProfileState = Infer<typeof chainProfileState>;

export type ChainFace = Infer<typeof chainFace>;

export type ChainPerson = Infer<typeof chainPerson>;

export type ChainCall = Infer<typeof chainCall>;

export type ProfileSponsorAsk = Infer<typeof profileSponsorAsk>;

export type PublicPerson = Infer<typeof publicPerson>;

export interface ChainPort
{
    readonly configured: boolean;
    readonly registry: string;
    readonly chainId: string;

    profile(userId: string, lang: string): Promise<ChainProfile | null>;

    person(handle: string, lang: string): Promise<ChainFace | null | undefined>;

    record(userId: string): Promise<string>;

    publish(userId: string): Promise<ChainCall[]>;

    /** Whether the server pays the gas of the profile's next write, and the request to sign when it does. */
    sponsor(userId: string): Promise<ProfileSponsorAsk>;

    /** That request, signed, sent with the server's key: the hash of the transaction. */
    sponsored(userId: string, input: { gas: string; deadline: number; signature: string }): Promise<{ hash: string }>;

    nfts(userId: string, offset: number, limit: number): Promise<NftPage>;

    nftImage(userId: string, contract: string, tokenId: string): Promise<{ type: string; bytes: Uint8Array } | null>;
}
