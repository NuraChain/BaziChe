import type { MatchView } from '../matches.types.ts';
import type { Engine } from '../../../engines/shared/engine.ts';
import type { MatchSeatRow } from '../matches.service.ts';
import type { Format } from '../../../engines/shared/sides.ts';

type SeatRow = Pick<MatchSeatRow, 'seat' | 'who' | 'timeouts' | 'result' | 'exit' | 'rating_before' | 'rating_after'> & Partial<Pick<MatchSeatRow, 'look' | 'ai'>>;

export function envelopeOf(engine: Pick<Engine, 'standings' | 'sideOf'> | null, state: unknown, rows: readonly SeatRow[], finished: boolean, format: Format): MatchView['players']
{
    const places = finished && engine !== null ? engine.standings(state) : null;

    return rows.map((row) => ({
        seat: row.seat,
        who: row.who,
        ...(row.ai ? { ai: true as const } : {}),
        ...(row.timeouts === null ? {} : { timeouts: row.timeouts }),
        ...(row.result == null ? {} : { result: row.result }),
        ...(row.result == null || row.exit == null ? {} : { exit: row.exit }),
        ...(row.rating_before == null || row.rating_after == null
            ? {}
            : { ratingBefore: row.rating_before, ratingAfter: row.rating_after }),
        ...(row.look === undefined || Object.keys(row.look).length === 0 ? {} : { look: row.look }),
        ...(engine === null ? {} : { side: engine.sideOf(row.seat, format) }),
        ...(places === null ? {} : { place: places.find((one) => one.seat === row.seat)?.place ?? rows.length })
    }));
}
