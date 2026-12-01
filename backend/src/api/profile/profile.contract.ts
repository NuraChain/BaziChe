/**
 * What the profile module lets the browser and other modules' schemas see: its schemas, the types
 * they infer, its port and its rules. Nothing here reaches the database; another module's schemas,
 * types and routes import this file rather than `index.ts`, so the browser's typecheck never meets
 * a decorated entity.
 */
export {
    achievementFamily,
    achievementLadder,
    achievementRarity,
    achievementRung,
    achievementScope,
    achievementSummary,
    achievementTier,
    avatarInput,
    avatarResult,
    chainCall,
    chainFace,
    chainPerson,
    chainProfile,
    chainProfileState,
    chainPublish,
    earnedAchievement,
    handleInput,
    handleResult,
    ladderQuery,
    matchHistory,
    matchHistoryEntry,
    personRecord,
    playerRecord,
    profileInput,
    profileSponsorAsk,
    profileSponsored,
    profileSponsorInput,
    progress,
    publicPerson
} from './profile.schema.ts';
export {
    type AchievementFamily,
    type AchievementLadder,
    type AchievementRarity,
    type AchievementSummary,
    type AchievementTier,
    type ChainCall,
    type ChainFace,
    type ChainPerson,
    type ChainPort,
    type ChainProfile,
    type ChainProfileState,
    type EarnedAchievement,
    type MatchHistory,
    type MatchHistoryEntry,
    type PersonRecord,
    type PlayerRecord,
    type ProfileSponsorAsk,
    type Progress,
    type PublicPerson
} from './profile.types.ts';
export {
    candidatesFor,
    checkHandle,
    handleFromAddress,
    type HandleRefusal,
    normalizeHandle
} from './profile.handle.ts';
