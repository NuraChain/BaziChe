import { boolean, enumOf, object, number, literal, array } from '@azerothjs/schema';
import { string } from '../../core/lib/wire.ts';

export const relation = enumOf(['me', 'friend', 'incoming', 'outgoing', 'blocked', 'none']);

export const muteSubject = enumOf(['person', 'conversation', 'game', 'notice']);

export const messageRefusal = enumOf(['blocked', 'strangers-off', 'minor-safety', 'self']);

/**
 * Somebody else, as this viewer is allowed to see them.
 *
 * `lastSeenAt` is ABSENT rather than null when the viewer may not have it. That is the privacy
 * switch being enforced where it cannot be undone: a client cannot render what it was never
 * sent, and a filter it was trusted to apply is a filter one code path forgets.
 */
export const personSummary = object({
    ai: literal(true).optional(),
    /** The HANDLE. Every person reference on this wire is one - see the identity notes. */
    id: string(),
    handle: string(),
    displayName: string(),

    /**
     * What they wrote about themselves, empty when they have written nothing.
     *
     * Not gated by privacy the way `lastSeenAt` is: a bio is a sentence somebody chose to publish
     * on their own profile, which is a different kind of fact from when they were last online.
     */
    bio: string(),

    avatar: string().optional(),
    hue: number(),
    isMinor: boolean(),
    lastSeenAt: string().optional(),

    /** The frame round their picture and the ground behind their name, looks they bought; absent for Classic. */
    deco: string().optional(),
    nameplate: string().optional()
});

/**
 * A request, and the PERSON on the other end of it.
 *
 * `from` and `to` are handles because that is how this wire names anybody, and the relation checks
 * compare them. The person travels as well, and has to: the browser renders a request row out of
 * `people.store`, which holds only what the server has actually sent. Sending handles alone meant a
 * request from somebody this browser had never seen rendered as NOTHING - the Requests tab counted
 * it in the badge and showed an empty panel underneath, with no way to accept or decline. That is
 * the ordinary case for a friend request, not an exotic one; a stranger is who sends you one.
 */
export const friendRequest = object({
    id: string(),
    from: string(),
    to: string(),
    at: string(),

    /** The other side, from the reader's point of view: the sender of an incoming request. */
    person: personSummary
});

export const mute = object({ kind: muteSubject, id: string() });

/** Everything one account knows about its own relationships. One call on boot. */
export const socialGraph = object({
    friends: array(personSummary),
    incoming: array(friendRequest),
    outgoing: array(friendRequest),
    blocked: array(personSummary),
    mutes: array(mute)
});

export const suggestion = object({ person: personSummary, mutual: number() });

export const suggestionList = object({ suggestions: array(suggestion) });

export const personList = object({ people: array(personSummary) });

export const namesQuery = object({ handles: string({ max: 2400 }) });

export const peopleQuery = object({ q: string({ max: 64 }) });

/**
 * A profile as seen by somebody in particular: the person, our relationship, and whether the
 * viewer may write to them. The last one is a SERVER answer, so the compose box can be honest
 * about a door the server is going to hold shut anyway.
 */
export const personView = object({
    person: personSummary,
    relation,
    mutual: number(),
    joinedAt: string().optional(),
    refusal: messageRefusal.optional(),

    /** The cover and colours of their profile, and what plays over it as it opens; absent for Classic. */
    theme: string().optional(),
    effect: string().optional()
});

export const personRef = object({ id: string() });

export const requestResult = object({ outcome: enumOf(['sent', 'accepted']) });

export const muteInput = object({ kind: muteSubject, id: string(), muted: boolean() });

export const reportCategory = enumOf(['harassment', 'spam', 'cheating', 'inappropriate', 'other']);

/**
 * What a report says, and what it may show.
 *
 * The disclosure is one message and never more. Under `nura-e2ee/v1` this server cannot read a
 * conversation, so moderation sees exactly what the reporter chose to show it - and `frankingKey`
 * is what makes that excerpt worth reading: with it the server recomputes the commitment the sender
 * published and its own MAC over it, and a fabricated message fails both. Without franking, "they
 * said this" would be an assertion anybody could make about anybody.
 */
export const reportInput = object({
    id: string(),
    category: reportCategory,

    conversationId: string().optional(),
    messageId: string().optional(),

    /** The words, in the clear, because disclosing them is the whole point of filing. */
    text: string().optional(),

    /** The key the commitment was made under. Sealed inside the message until a reader shows it. */
    frankingKey: string().optional(),

    /** Also to the staff of the group whose room the line is in (MS-D40). Only with the line shown. */
    group: literal(true).optional(),

    /** The reporter's own words, optional, for what the category does not say. */
    details: string({ max: 1000 }).optional()
});

export const reportResult = object({ id: string() });

export const reportEntry = object({
    id: string(),
    against: string(),
    category: reportCategory,
    status: enumOf(['received', 'reviewed', 'actioned']),
    at: string()
});

export const reportList = object({ reports: array(reportEntry) });

/**
 * The two switches an account controls, and the one it does not.
 *
 * `isMinor` rides along because the UI has to say WHY a switch is disabled. A control that is
 * simply dead, with no reason given, reads as a bug.
 */
export const privacy = object({
    allowStrangerMessages: boolean(),
    showOnline: boolean(),
    isMinor: boolean()
});

export const privacyInput = object({
    allowStrangerMessages: boolean(),
    showOnline: boolean()
});
