import { object, number, boolean, array, union, literal } from '@azerothjs/schema';
import { string } from '../../core/lib/wire.ts';
import { VISITOR_SHAPE } from './invites.policy.ts';

/**
 * The reader's own code and the link that carries it (`next` is when a new one may be made, while
 * that is still ahead), what came of their links over every code they have had (the devices that
 * opened one, a device a day, the friends who joined and those who played).
 */
export const inviteSummary = object({
    code: string(),
    link: string(),
    since: string(),
    next: string().optional(),
    visits: number(),
    joined: number(),
    played: number()
});

export const inviteFace = object({
    handle: string(),
    displayName: string(),
    avatar: string().optional(),
    hue: number(),
    deco: string().optional()
});

/**
 * What a link's page shows of whoever invited: their face as their public profile shows it, and
 * nothing where that profile shows nothing (a minor), though the link still works.
 */
export const inviteCard = object({ inviter: inviteFace.optional() });

/** Somebody the reader invited: their face, when they joined and whether they have played, and nothing else of them. */
export const invitedPeople = object({
    people: array(object({ person: inviteFace, joinedAt: string(), played: boolean() })),
    cursor: string().optional()
});

export const invitedQuery = object({ cursor: string({ max: 80 }).optional() });

/**
 * The top inviters: friends whose invite counted, all time, each in a place of their own; and the reader's own place when they are on it. `listed`
 * says whether the reader let themselves be shown.
 */
export const inviteBoard = object({
    listed: boolean(),
    rows: array(object({ place: number(), person: inviteFace, friends: number() })),
    me: object({ place: number(), friends: number() }).optional()
});

/** Whether the reader is shown among the top inviters. */
export const inviteListed = object({ listed: boolean() });

/**
 * What the reader's invites have earned them at tables played for NURA: the part of each seat's fee
 * the vault pays whoever brought that player in, the fee it is a part of, and everything the vault
 * has paid the reader's wallet so far, which already sits in their balance there. Off where the server
 * keeps no vault, or the reader has no wallet.
 */
export const inviteEarnings = union([
    object({ tables: literal(false) }),
    object({ tables: literal(true), share: number(), fee: number(), earned: string() })
]);

export const inviteListedInput = object({ on: boolean() });

export const inviteVisitInput = object({ visitor: string({ pattern: VISITOR_SHAPE }) });
