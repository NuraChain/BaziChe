/** Profile: a person's public page, achievements, avatar and handle, and their profile on chain. The module's public surface. */
import { Achievement } from './entities/achievement.entity.ts';
import { Avatar } from './entities/avatar.entity.ts';
import { ProfileSponsorship } from './entities/profile-sponsorship.entity.ts';
import { UserAchievement } from './entities/user-achievement.entity.ts';

export * from './profile.contract.ts';
export { type AchieveService, createAchieveService, ownMatches, ownOf } from './achievements/achievements.service.ts';
export { type ChainPortDeps, createChainPort } from './profile.port.ts';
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
