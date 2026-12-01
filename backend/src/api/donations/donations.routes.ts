import { feature } from '@azerothjs/http/api';
import { offChain, type SessionGuard } from '../../core/http/auth.ts';
import {
    donation,
    donationInput,
    donationPaying,
    donationPlayers,
    donationPlayersQuery,
    donationSentInput,
    donations,
    donationsAcceptInput,
    donationsAccepting,
    donationsQuery,
    donationsState
} from './donations.schema.ts';
import type { DonatePort } from './donations.types.ts';

/** Donations: tips sent to players, and whether a player takes them: the routes. */
export function donationsRoutes(ports: { donate: DonatePort }, session: SessionGuard)
{
    return {
        donations: feature('/donations', [session], (routes) => ({
            state: routes.get('/', { output: donationsState }, (context) => context.principal.guest === true
                ? { open: false as const }
                : ports.donate.state(context.principal.userId)),

            accept: routes.post('/accepting', { input: donationsAcceptInput, output: donationsAccepting }, (context) =>
            {
                offChain(context.principal);
                return ports.donate.accept(context.principal.userId, context.input.on);
            }),

            players: routes.get('/players', { query: donationPlayersQuery, output: donationPlayers },
                (context) => ports.donate.players(context.principal.userId, context.query.match)),

            /**
             * A gift, and the call the reader's wallet sends to make it. Nothing is confirmed for the
             * answer: the gift is the player's when `ArcadeTips` holds it under the giver and its id.
             */
            give: routes.post('/', { input: donationInput, output: donationPaying }, (context) =>
            {
                offChain(context.principal);
                return ports.donate.prepare(context.principal.userId, context.input);
            }),

            history: routes.get('/history', { query: donationsQuery, output: donations },
                (context) => ports.donate.history(context.principal.userId, context.query.side, context.query.cursor ?? null)),

            one: routes.get('/:id', { output: donation }, (context) => ports.donate.one(context.principal.userId, context.params.id)),

            sent: routes.post('/:id/sent', { input: donationSentInput, output: donation },
                (context) => ports.donate.sent(context.principal.userId, context.params.id, context.input.hash))
        }))
    };
}
