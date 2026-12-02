import type { GameId } from '../../../shared/data/games.ts';
import type { BedState } from '../../../engine/core/bed.ts';

/** Plays the background behind a table's page, fetched as a chunk of its own; answers how to stop it. */
export function startBed(table: string, game: GameId, said: (state: BedState) => void)
{
    let stop: (() => void) | null = null;
    let gone = false;

    void import('./bed.store.ts')
        .then((module) =>
        {
            if (!gone)
            {
                stop = module.useBed().hold(table, game, said);
            }
        })
        .catch(() => undefined);

    return () =>
    {
        gone = true;
        stop?.();
    };
}
