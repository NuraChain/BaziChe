import { number, enumOf, object, literal, array, boolean } from '@azerothjs/schema';
import { string } from '../../core/lib/wire.ts';
import { REASONS } from './rules/state.ts';

export const chessSeat = number({ int: true, min: 0, max: 1 });

export const chessSquare = number({ int: true, min: 0, max: 63 });

export const chessPiece = enumOf(['P', 'N', 'B', 'R', 'Q', 'K', 'p', 'n', 'b', 'r', 'q', 'k']);

export const chessPromotion = enumOf(['q', 'r', 'b', 'n']);

const chessBank = number({ int: true, min: 0, max: 86_400_000 });

/**
 * A chess board, which is the same for every reader: nothing is hidden. The position itself
 * travels (the 64 squares from a1, the side to move, the castling rights and the en passant square)
 * so the browser works out what may be played with the server's own move generator, as a
 * backgammon board does with its `stage`.
 */
export const chessBoard = object({
    kind: literal('chess'),
    white: chessSeat,
    board: string({ min: 64, max: 64, pattern: /^[.PNBRQKpnbrqk]{64}$/ }),
    turn: enumOf(['w', 'b']),
    castling: string({ max: 4, pattern: /^K?Q?k?q?$/ }),
    ep: chessSquare.optional(),
    halfmove: number({ int: true, min: 0, max: 9999 }),
    fullmove: number({ int: true, min: 1, max: 9999 }),
    ply: number({ int: true, min: 0, max: 99_999 }),
    last: object({ from: chessSquare, to: chessSquare }).optional(),
    clock: object({
        base: chessBank,
        increment: number({ int: true, min: 0, max: 600_000 }),
        left: array(chessBank, { min: 2, max: 2 })
    }).optional(),
    notation: array(string({ max: 12 })),
    moved: array(boolean(), { min: 2, max: 2 }),
    offer: chessSeat.optional(),
    offered: array(number({ int: true, min: -1, max: 9999 }), { min: 2, max: 2 }),
    over: object({ reason: enumOf(REASONS), winner: chessSeat.optional() }).optional()
});

export const chessMove = object({
    e: enumOf(['colours', 'move', 'offer', 'accept', 'decline', 'resign', 'flag', 'forfeit', 'finish']),
    seat: chessSeat.optional(),
    white: chessSeat.optional(),
    from: chessSquare.optional(),
    to: chessSquare.optional(),
    piece: chessPiece.optional(),
    captured: chessPiece.optional(),
    promotion: chessPromotion.optional(),
    castle: enumOf(['k', 'q']).optional(),
    enPassant: boolean().optional(),
    check: boolean().optional(),
    mate: boolean().optional(),
    san: string({ max: 12 }).optional(),
    reason: string({ max: 16 }).optional(),
    winner: chessSeat.optional()
});

export const chessLog = object({
    kind: literal('chess'),
    moves: array(chessMove)
});

/** A move names its squares and, reaching the last rank, its piece; an offer, an answer to one and a claim of a fallen flag name nothing. Resigning is the platform's own verb. */
export const chessPlay = object({
    kind: literal('chess'),
    verb: enumOf(['move', 'offer', 'accept', 'decline', 'flag']),
    from: chessSquare.optional(),
    to: chessSquare.optional(),
    promotion: chessPromotion.optional()
});
