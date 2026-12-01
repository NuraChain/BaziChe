import type { createCatalogueService } from './games.service.ts';
import type { CataloguePort, LiveCounts } from './games.types.ts';

/** What createCataloguePort is given by the composition root. */
export interface CataloguePortDeps
{
    catalogue: ReturnType<typeof createCatalogueService>;
    liveNow: () => Promise<LiveCounts>;
}

/** Games: the catalogue, who is playing now, and the leaderboards: the port the routes call. */
export function createCataloguePort({ catalogue, liveNow }: CataloguePortDeps): CataloguePort
{
    return { ...catalogue, live: liveNow };
}
