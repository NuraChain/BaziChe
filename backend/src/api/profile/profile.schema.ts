import { enumOf, object, number, record, array, boolean, union, literal } from '@azerothjs/schema';
import { RARITY_IDS } from './achievements/achievements.rarity.ts';
import { string, localizedText } from '../../core/lib/wire.ts';
import { nftMark } from '../nfts/nfts.contract.ts';

export const achievementTier = enumOf(['bronze', 'silver', 'gold', 'platinum', 'diamond']);

export const achievementRarity = enumOf(RARITY_IDS);

export const earnedAchievement = object({
    id: string(),
    name: localizedText,
    blurb: localizedText,
    icon: string(),
    tier: achievementTier,
    rarity: achievementRarity,
    holders: number(),
    game: string().optional(),
    earnedAt: string(),

    /** A legendary achievement minted, or being minted, into its earner's wallet. */
    nft: nftMark.optional()
});

/**
 * A person's record at one game, and every number in it is something that happened.
 *
 * This is the shape that replaces the level, the skill band and the reliability score - all three
 * deleted because a seeded RNG produced them. Nothing here is derived from a coin flip: `rating`
 * moves only when a match this server arbitrated was really won, and the rest are counts.
 */
export const playerRecord = object({
    game: string(),
    rating: number(),
    peak: number(),
    played: number(),
    won: number(),
    drawn: number(),
    abandoned: number(),
    streak: number(),
    bestStreak: number(),

    /**
     * What this person did at this game, named by the engine that ran it.
     *
     * `captures`, `rolls` and `tokensHome` were three required numbers here, which is ludo's
     * vocabulary on a shape every game shares - a card game would have had to send three zeroes
     * that mean nothing. An open record instead, because the reader is a profile that DISPLAYS
     * them: nothing on either side decides anything by one, so a counter this client has no word
     * for renders as nothing rather than as its own name, the rule `lib/lines.ts` already follows.
     */
    tallies: record(number()),

    xp: number()
});

/**
 * How much somebody has played, and what that pile is called.
 *
 * `xp` is the sum of the per-game totals and is never stored as its own column - a second copy of a
 * derivable fact is the mistake `tables.status` exists to avoid. `level`, `into` and `span` are
 * computed from it by `engines/shared/levels.ts` and travel together because a bar needs all three
 * and no two of them can produce the third.
 *
 * A level unlocks NOTHING. There is no inventory, no balance and nothing that grants one, and a
 * level that implied otherwise would be the same class of claim as the provably-fair badge - a
 * promise shipped ahead of its mechanism. It says how much somebody has played, which is true.
 */
export const progress = object({
    xp: number(),
    level: number(),
    into: number(),
    span: number()
});

export const achievementFamily = object({
    id: string(),
    game: string().optional(),
    icon: string(),
    name: localizedText,
    have: number(),
    earned: number(),
    total: number(),
    tier: achievementTier.optional(),
    next: object({
        step: number(),
        need: number(),
        tier: achievementTier,
        blurb: localizedText
    }).optional()
});

export const achievementScope = object({
    game: string().optional(),
    earned: number(),
    total: number()
});

export const achievementSummary = object({
    scopes: array(achievementScope),
    families: array(achievementFamily),
    recent: array(earnedAchievement)
});

export const achievementRung = object({
    step: number(),
    need: number(),
    tier: achievementTier,
    rarity: achievementRarity,
    holders: number(),
    name: localizedText,
    blurb: localizedText,
    earnedAt: string().optional()
});

export const achievementLadder = object({
    family: achievementFamily,
    rungs: array(achievementRung)
});

export const ladderQuery = object({ game: string({ max: 32 }).optional() });

export const personRecord = object({
    handle: string(),
    progress,
    games: array(playerRecord),
    achievements: achievementSummary
});

export const matchHistoryEntry = object({
    id: string(),
    game: string(),
    finishedAt: string(),
    result: enumOf(['won', 'drawn', 'lost', 'abandoned', 'void']),
    ratingBefore: number().optional(),
    ratingAfter: number().optional(),

    aiPlayers: array(string()).optional(),
    /** Everybody who played, by handle, in seat order. */
    players: array(string())
});

export const matchHistory = object({
    matches: array(matchHistoryEntry),
    cursor: string().optional()
});

/** Claiming a different @handle. The unique index arbitrates, exactly as it does at creation. */
export const handleInput = object({ handle: string({ trim: true, min: 2, max: 32 }) });

/**
 * The part of a profile somebody writes for themselves.
 *
 * Both bounds are the COLUMN's, stated here because that is where a wire shape is decided once:
 * `display_name` is `text` but the product renders it in one line, and a bio that reached Postgres
 * over-long would come back as 22001, which is a 500 any signed-in caller could produce.
 *
 * The handle is not here. It is claimed by INSERT against a unique index and can be REFUSED, so it
 * has its own route and its own answer; folding it in would make one request that half-succeeds.
 */
export const profileInput = object({
    displayName: string({ trim: true, min: 1, max: 40 }),
    bio: string({ trim: true, max: 240 }),
    avatar: string({ trim: true, max: 256 }).optional()
});

export const avatarInput = object({ data: string({ nonempty: true, max: 87_384 }) });

export const avatarResult = object({ url: string() });

export const handleResult = object({ handle: string() });

export const chainProfile = object({
    id: string(),
    owner: string(),
    username: string(),
    displayName: string(),
    bio: string(),
    avatar: string(),
    cover: string(),
    location: string(),
    jobTitle: string(),
    company: string(),
    record: string(),
    updatedAt: string()
});

export const chainProfileState = object({
    configured: boolean(),
    registry: string(),
    chainId: string(),
    record: string(),
    profile: chainProfile.optional()
});

export const chainFace = object({
    username: string(),
    displayName: string(),
    bio: string(),
    avatar: string()
});

export const chainPerson = object({
    configured: boolean(),
    profile: chainFace.optional()
});

export const chainCall = object({
    to: string(),
    data: string(),
    kind: enumOf(['create', 'fields'])
});

export const chainPublish = object({ calls: array(chainCall) });

/**
 * Whether the server pays the gas of the profile's next write: no while it pays for nothing
 * (`off`), while the reader's wallet can pay (`pays`), past the day's limits (`limit`) or for a
 * write heavier than it pays for (`heavy`); yes with the request to sign, the gas it names and when
 * it stops being good.
 */
export const profileSponsorAsk = union([
    object({ sponsored: literal(false), why: enumOf(['off', 'pays', 'limit', 'heavy']) }),
    object({ sponsored: literal(true), typedData: string(), gas: string(), deadline: number() })
]);

export const profileSponsorInput = object({
    gas: string({ min: 1, max: 10 }),
    deadline: number({ int: true }),
    signature: string({ min: 132, max: 132 })
});

export const profileSponsored = object({ hash: string() });

/**
 * A profile as somebody who is not signed in sees it: the face and when they joined, and nothing a
 * relationship decides. No online state, no last seen, no friends, and no account under 18 at all.
 */
export const publicPerson = object({
    person: object({
        ai: literal(true).optional(),
        handle: string(),
        displayName: string(),
        bio: string(),
        avatar: string().optional(),
        hue: number(),

        /** Looks somebody bought to be seen in: public by what they are, and with the page's two, all a set is worked out from. */
        deco: string().optional(),
        nameplate: string().optional()
    }),
    joinedAt: string(),
    theme: string().optional(),
    effect: string().optional()
});
