import type { GameId } from '../../../shared/data/games.ts';

/**
 * How many can sit at each game's table, smallest first.
 *
 * Apart from the rest of a table's rules because the public pages say these and nothing else: through
 * `TABLE_RULES` they would carry the server's clocks and teams into a chunk with no use for them.
 */
export const SEATS: Readonly<Record<GameId, readonly number[]>> = {
    hokm: [2, 3, 4],
    poker: [2, 3, 4, 5, 6, 7, 8, 9],
    backgammon: [2],
    ludo: [2, 3, 4],
    chess: [2]
};
