import type { createDonationService } from './donations.service.ts';
import type { DonatePort } from './donations.types.ts';

/** What createDonatePort is given by the composition root. */
export interface DonatePortDeps
{
    donations: ReturnType<typeof createDonationService>;
}

/** Donations: tips sent to players, and whether a player takes them: the port the routes call. */
export function createDonatePort({ donations }: DonatePortDeps): DonatePort
{
    return {
        state: (me) => donations.state(me),
        accept: (me, on) => donations.accept(me, on),
        players: (me, matchId) => donations.players(me, matchId),
        prepare: (me, input) => donations.prepare(me, input),
        one: (me, id) => donations.one(me, id),
        sent: (me, id, hash) => donations.sent(me, id, hash),
        history: (me, side, cursor) => donations.history(me, side, cursor)
    };
}
