import { object, number, literal, boolean, array, enumOf } from '@azerothjs/schema';
import { string } from '../../core/lib/wire.ts';

/**
 * A game somebody is playing.
 *
 * The board is the server's. A client is told where every token stands and, when it is their turn,
 * which of their own tokens may move - it is never asked to work either out, and there is no field
 * anywhere on the way in that carries a dice value. `rev` is how a client notices it missed a
 * realtime frame: every answer carries it, and a doorbell naming a higher one means read again.
 */
export const matchToken = object({
    piece: number(),
    at: number(),
    cell: object({ col: number(), row: number() }).optional()
});

/**
 * The BOARD, composed by the engine for one viewer.
 *
 * `matchView` used to carry a required `tokens` array with 15x15 grid cells, a `die` and a
 * `moves: number[]` - which is a ludo turn on a route every game shares. A hokm hand, a poker pot
 * and a backgammon dice pair have nowhere to go in that shape, and a card game would have had to
 * send an empty token array that means nothing.
 *
 * A discriminated union rather than an opaque blob, because a schema file is where a wire shape is
 * decided exactly once and the browser infers its type from this declaration. A game joins by
 * adding a member here and a `view` to its engine; nothing else in the shared path changes.
 *
 * **This is the shape that makes hidden information possible at all.** The engine is handed the
 * viewer's seat and composes what that seat may know - so a hand a player must not see is not
 * filtered out on the way past, it is never built.
 */
export const ludoBoard = object({
    kind: literal('ludo'),

    /** The roll waiting to be used, absent when the player still has to roll. Public in ludo. */
    die: number().optional(),

    /** THIS viewer's legal moves, empty unless it is their turn and they have rolled. */
    moves: array(number()),

    controls: number({ int: true, min: 0, max: 3 }),

    seats: array(object({
        seat: number(),
        colour: string(),
        tokens: array(matchToken),
        home: number(),
        out: boolean(),
        side: number({ int: true, min: 0, max: 3 })
    }))
});

/**
 * One thing that happened, flattened.
 *
 * The engine's events are a union and the wire is a record, so every arm's fields are optional here
 * and `e` says which ones are filled. Declared rather than left open: this is what the board
 * animates from, and a payload nobody has described is one a renderer guesses at.
 */
/**
 * One thing that happened in a ludo turn.
 *
 * Eight event names, a piece, a die and a victim: this is ludo's vocabulary and it sat on a route
 * every game shares, which is the same defect the board had. A hokm trick and a poker raise have
 * nowhere to put themselves in this shape, and a card game would have had to borrow `piece` to mean
 * a card.
 */
export const ludoMove = object({
    e: enumOf(['roll', 'enter', 'step', 'capture', 'home', 'pass', 'forfeit', 'finish']),
    seat: number().optional(),
    owner: number().optional(),
    piece: number().optional(),
    from: number().optional(),
    to: number().optional(),
    victim: number().optional(),
    victimPiece: number().optional(),
    die: number().optional(),
    why: string().optional(),
    reason: string().optional(),
    side: number().optional(),
    seats: array(number({ int: true, min: 0, max: 3 }), { max: 4 }).optional()
});

export const ludoLog = object({
    kind: literal('ludo'),
    moves: array(ludoMove)
});

/**
 * What a player asks a LUDO board to do, and the third shape discriminated by the game's name.
 *
 * There were two routes here - `/roll` and `/move` - which are ludo's verbs on a feature every game
 * shares. Hokm plays a card and calls a trump, backgammon doubles and takes, poker raises; three
 * more routes each, on a path whose authorisation, idempotency and revision check are identical
 * every time. One route carrying a per-game action is the same answer `matchBoard` and `matchLog`
 * already give for what comes back.
 *
 * **There is no `die` here and there cannot be one.** `roll` asks the SERVER to draw; the engine is
 * handed a `Draws` and takes the number itself, so there is no field on the way in that could carry
 * a result and no randomness inside an engine to subvert. `ludo-dice.spec.ts` reads this file as
 * text and fails if one appears.
 */
export const ludoPlay = object({
    kind: literal('ludo'),
    verb: enumOf(['roll', 'move']),

    /** Which of the caller's own four tokens to move. Absent on a roll, which names nothing. */
    piece: number({ int: true, min: 0, max: 3 }).optional()
});
