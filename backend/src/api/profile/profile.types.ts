import type { Infer } from '@azerothjs/schema';
import type { achievementTier, achievementRarity, earnedAchievement, playerRecord, progress, achievementFamily, achievementSummary, achievementLadder, personRecord, matchHistoryEntry, matchHistory, publicPerson } from './profile.schema.ts';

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
