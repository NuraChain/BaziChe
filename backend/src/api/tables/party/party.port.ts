import type { PartyPort } from '../tables.types.ts';
import type { PartyWhy, createParties } from './party.parties.ts';
import { partyRefused } from './internal/party.refusals.ts';

/** What createPartyPort is given by the composition root. */
export interface PartyPortDeps
{
    party: ReturnType<typeof createParties>;
}

/** Tables: where people sit down to play, quick tables, and parties that go to one together: the port the routes call. */
export function createPartyPort({ party }: PartyPortDeps): PartyPort
{
    const teamed = (answer: { ok: true } | { ok: false; why: PartyWhy }) =>
    {
        if (!answer.ok)
        {
            throw partyRefused(answer.why);
        }
    };

    return {
        state: (me) => party.state(me),

        async invite(me, handle, game)
        {
            teamed(await party.invite(me, handle, game));

            return party.state(me);
        },

        async accept(me, partyId)
        {
            teamed(await party.accept(me, partyId));

            return party.state(me);
        },

        async decline(me, partyId)
        {
            teamed(party.decline(me, partyId));
        },

        async leave(me, partyId)
        {
            teamed(party.leave(me, partyId));
        }
    };
}
