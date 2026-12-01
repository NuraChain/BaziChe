import { boolean, enumOf, object, number, array } from '@azerothjs/schema';
import { string } from '../../core/lib/wire.ts';

export const notificationKind = enumOf([
    'friend-request',
    'friend-accepted',
    'group-added',
    'table-invite',
    'table-removed',
    'message',

    /**
     * Your go, at a table that gives you a day to take it.
     *
     * Written only for `turns` tables. A live table gives forty-five seconds to somebody already
     * looking at the board, so one of these per turn there would be noise nobody wants - and the
     * sweep plays the turn of anybody who walked away from one.
     */
    'turn',

    /** Somebody's account was made through the reader's link. */
    'invite-joined',

    /** Somebody who came in through the reader's link has played a first game, and the invite counts. */
    'invite-played',

    /** A friend bought the reader a look, and it is theirs now. */
    'gift',

    /** Somebody watching a game the reader plays gave them NURA, and the gift is theirs now. */
    'donation',

    /** Somebody asked to join a group the reader may let people into. */
    'group-request',

    /** The reader asked to join a group, and somebody there let them in. */
    'group-approved',

    /** A group is the reader's now: its owner handed it on, or left it to them. */
    'group-owner',

    /** Somebody put the reader in a channel; `channelId` is its slug, as a group's `groupId` is. */
    'channel-invite',

    /** A line in a group the reader helps run was reported, and the copy is theirs to work. Nobody is named. */
    'group-report',

    /** Somebody is calling the reader; taken back once it is answered or declined (MS-D35). */
    'call',

    /** A call the reader did not answer: missed, called off by whoever rang, or rung while they were busy. */
    'call-missed',

    /** Somebody started a voice chat in a group the reader is in; taken back once it ends. */
    'group-call'
]);

/**
 * What a notification points at, as a closed set.
 *
 * The same rule `lineParams` follows, for the same reason: a notification carries an id the
 * client resolves, never a sentence somebody wrote. The row is `jsonb` and would take anything;
 * this is what stops it.
 */
export const notificationRef = object({
    conversationId: string().optional(),
    tableId: string().optional(),
    groupId: string().optional(),
    channelId: string().optional(),
    requestId: string().optional(),
    personId: string().optional(),
    game: string().optional(),
    item: string().optional(),

    /** Wei: what a donation gave. */
    amount: string({ pattern: /^[0-9]{1,40}$/ }).optional()
});

/**
 * One notification.
 *
 * `count` is how many times it has happened since it was last read - twelve messages in one
 * conversation are ONE of these with a count of twelve. There is no text: the client composes the
 * sentence from `kind`, `actor` and `count` at display time, so it follows a language switch.
 */
export const notification = object({
    id: string(),
    kind: notificationKind,

    /** The handle of whoever caused it, absent for anything the product announces itself. */
    actor: string().optional(),

    ref: notificationRef,
    count: number(),
    at: string(),
    read: boolean()
});

export const notificationPage = object({
    items: array(notification),
    hasMore: boolean(),
    cursor: string().optional(),
    unread: number()
});

/** The server's push public key, absent only while it cannot reach the one it keeps. */
export const pushKey = object({ key: string().optional() });

export const pushSubscribeInput = object({
    endpoint: string(),
    p256dh: string(),
    auth: string()
});

export const pushEndpoint = object({ endpoint: string() });

export const notificationQuery = object({ cursor: string().optional(), notice: string({ max: 16 }).optional() });
