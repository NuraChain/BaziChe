/** Profile: a person's public page, achievements, avatar and handle, and their profile on chain. The module's public surface. */
import { Achievement } from './entities/achievement.entity.ts';
import { Avatar } from './entities/avatar.entity.ts';
import { ProfileSponsorship } from './entities/profile-sponsorship.entity.ts';
import { UserAchievement } from './entities/user-achievement.entity.ts';

export * from './profile.contract.ts';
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
export { type AchieveService, createAchieveService, ownMatches, ownOf } from './achievements/achievements.service.ts';
export {
    AVATAR_MAX_BYTES,
    avatarFile,
    avatarHashOf,
    type AvatarType,
    avatarUrl,
    sniffAvatar
} from './profile.avatar.ts';
export {
    callsFor,
    type ChainProfiles,
    type ChainSettings,
    createChainProfiles,
    LENS_ABI,
    type ProfileFields,
    RECORD_KEY,
    RECORD_MAX_BYTES,
    recordValue,
    REGISTRY_ABI
} from './profile.chain.ts';
export {
    candidatesFor,
    checkHandle,
    handleFromAddress,
    type HandleRefusal,
    normalizeHandle
} from './profile.handle.ts';
export { type ChainPortDeps, createChainPort } from './profile.port.ts';
export { profileRoutes } from './profile.routes.ts';
export {
    type CallFor,
    createProfileSponsorship,
    SPONSOR_GAS_MOST,
    SPONSOR_REFUSALS,
    SPONSOR_WINDOW_SECONDS,
    SPONSORED_A_DAY,
    SPONSORED_ALL_A_DAY,
    type SponsorInput,
    type SponsorRefusal
} from './profile.sponsor.ts';
export { Achievement, Avatar, ProfileSponsorship, UserAchievement };

/** The module's entities, for the data source. */
export const PROFILE_ENTITIES = [Achievement, Avatar, ProfileSponsorship, UserAchievement];
