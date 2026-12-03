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
    earnedAchievement,
    handleInput,
    handleResult,
    ladderQuery,
    matchHistory,
    matchHistoryEntry,
    personRecord,
    playerRecord,
    profileInput,
    progress,
    publicPerson
} from './profile.schema.ts';
export {
    type AchievementFamily,
    type AchievementLadder,
    type AchievementRarity,
    type AchievementSummary,
    type AchievementTier,
    type ChainPort,
    type EarnedAchievement,
    type MatchHistory,
    type MatchHistoryEntry,
    type PersonRecord,
    type PlayerRecord,
    type Progress,
    type PublicPerson
} from './profile.types.ts';
export { familiesOf, GAME_FAMILIES, GLOBAL_FAMILIES, RUNGS } from './achievements/achievements.families.ts';
export {
    dense,
    type Family,
    type GlobalFact,
    type GlobalFacts,
    type LadderFacts,
    linear,
    measure,
    type Metric,
    type Pace,
    reached,
    type Rung,
    rungId,
    rungsOf,
    scopeOf,
    type Tier,
    tierAt
} from './achievements/achievements.ladders.ts';
export { type Rarity, RARITY_IDS, RARITY_SHARE, rarityAt } from './achievements/achievements.rarity.ts';
export {
    AVATAR_MAX_BYTES,
    avatarFile,
    avatarHashOf,
    type AvatarType,
    avatarUrl,
    sniffAvatar
} from './profile.avatar.ts';
export {
    candidatesFor,
    checkHandle,
    handleFromAddress,
    type HandleRefusal,
    normalizeHandle
} from './profile.handle.ts';
