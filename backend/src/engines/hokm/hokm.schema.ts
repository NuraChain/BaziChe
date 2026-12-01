import { object, literal, enumOf, number, array, boolean } from '@azerothjs/schema';
import { string } from '../../core/lib/wire.ts';

/**
 * A hokm board, composed for ONE viewer, and the reason the seam takes a seat.
 *
 * `hand` is this reader's cards and nobody else's ever appear - not as a field, not as a null, not
 * as a flag. What the others hold is a COUNT, which is what you can see across a real table, and
 * the trick in front of everybody is face up because it is face up.
 *
 * During `trump` at three and four every count but the Hâkem's is zero, because the deal has not
 * happened: the privacy is in the state rather than in this projection, so a careless reader has
 * nothing to leak. At two, `offer` and `glimpse` reach only the drawer, the stock is a count, and
 * nothing describes a card put face down.
 */
export const hokmBoard = object({
    kind: literal('hokm'),

    phase: enumOf(['trump', 'discard', 'draw', 'tricks']),

    hakem: number(),

    /** Derived from the Hâkem rather than stored, so the two can never disagree. */
    dealer: number(),

    trump: enumOf(['clubs', 'diamonds', 'hearts', 'spades']).optional(),

    turn: number(),

    /** The seat that led the trick in progress, so each card on the table has an owner. */
    lead: number(),

    /** THIS reader's cards, and empty for somebody watching. */
    hand: array(number()),

    /** What this reader may legally play right now, which is empty unless it is their turn. */
    plays: array(number()),

    trick: array(number()),

    /**
     * The trick just gathered, which is face up at a real table until the winner picks it up. The
     * fourth card and the resolution land in one response here, so without this everybody who did
     * not take it watches their own card leave and never sees what beat it.
     */
    took: object({
        lead: number(),
        cards: array(number()),
        seat: number()
    }).optional(),

    seats: array(object({
        seat: number(),
        side: number(),
        held: number(),
        tricks: number(),
        out: boolean()
    })),

    points: array(number()),

    target: number(),
    round: number(),
    needed: number({ int: true, min: 7, max: 7 }).optional(),
    full: number({ int: true, min: 13, max: 17 }),
    offer: number({ int: true, min: 0, max: 51 }).optional(),
    glimpse: number({ int: true, min: 0, max: 51 }).optional(),
    stock: number({ int: true, min: 0, max: 42 }).optional(),
    discard: number({ int: true, min: 2, max: 3 }).optional()
});

/**
 * What happened in one action, composed by the ENGINE for one viewer.
 *
 * The discriminant is on the action rather than on each event, because an action belongs to exactly
 * one game and repeating the game's name beside every capture would be noise. Same shape as
 * `matchBoard`, and for the same reason: `since` handed every action's raw event array to every
 * player, so a deal, a draw or anything else a game writes into its own log would have been
 * readable by asking for revision zero.
 */
export const hokmMove = object({
    e: enumOf(['trump', 'card', 'trick', 'hand', 'deal', 'discard', 'draw', 'forfeit', 'finish']),
    seat: number().optional(),
    suit: string().optional(),
    card: number().optional(),
    side: number().optional(),
    points: number().optional(),
    kot: boolean().optional(),
    hakem: number().optional(),
    reason: string().optional()
});

/**
 * Hokm's log needs no filtering and that is a property of what is LOGGED, not of the filter.
 *
 * A card is played face up, a trump is declared out loud, a trick is taken in front of everybody
 * and a hand is scored on a sheet - every event here is public at a real table. The deal, the draw
 * and the cards put face down are not events - a discard or a draw names only the seat - which keeps
 * the private things in the game out of an append-only ledger that `since` hands back from revision
 * zero forever.
 */
export const hokmLog = object({
    kind: literal('hokm'),
    moves: array(hokmMove)
});

/**
 * What a player asks a hokm board to do: name the trump, put cards face down, keep or pass a drawn
 * card, or play one of their own cards. Keep and pass name no card, because the payload is stored as
 * asked and a pass naming its card would write a face-down card into the ledger.
 *
 * `card` is bounded to the deck here rather than trusted, for the reason every bounded column in
 * this file states - an out-of-range number reaching Postgres comes back as a 500 that any signed-in
 * caller could produce. Whether the card is in their HAND is the engine's question, not the wire's.
 */
export const hokmPlay = object({
    kind: literal('hokm'),
    verb: enumOf(['trump', 'card', 'discard', 'keep', 'reject']),
    suit: enumOf(['clubs', 'diamonds', 'hearts', 'spades']).optional(),
    card: number({ int: true, min: 0, max: 51 }).optional(),
    cards: array(number({ int: true, min: 0, max: 51 }), { min: 2, max: 3 }).optional()
});
