import { feature } from '@azerothjs/http/api';
import type { SessionGuard } from '../../core/http/auth.ts';
import {
    inviteBoard,
    inviteEarnings,
    inviteListed,
    inviteListedInput,
    inviteSummary,
    invitedPeople,
    invitedQuery
} from './invites.schema.ts';
import type { InvitePort } from './invites.types.ts';

/** Invites: invite codes, who came through them, and what inviting earns: the routes. */
export function invitesRoutes(ports: { invites: InvitePort }, session: SessionGuard)
{
    return {
        /**
         * The reader's own invite code with what came of it, a new code in its place, the people they
         * invited, the top inviters, and whether the reader is shown among them.
         */
        invites: feature('/invites', [session], (routes) => ({
            summary: routes.get('/', { output: inviteSummary }, (context) => ports.invites.summary(context.principal.userId)),

            renew: routes.post('/code', { output: inviteSummary }, (context) => ports.invites.renew(context.principal.userId)),

            people: routes.get('/people', { query: invitedQuery, output: invitedPeople },
                (context) => ports.invites.people(context.principal.userId, context.query.cursor ?? null)),

            board: routes.get('/top', { output: inviteBoard }, (context) => ports.invites.board(context.principal.userId)),

            listed: routes.get('/listed', { output: inviteListed }, (context) => ports.invites.listed(context.principal.userId)),

            earnings: routes.get('/earnings', { output: inviteEarnings }, (context) => context.principal.guest === true
                ? { tables: false as const }
                : ports.invites.earnings(context.principal.userId)),

            list: routes.post('/listed', { input: inviteListedInput, output: inviteListed },
                (context) => ports.invites.list(context.principal.userId, context.input.on))
        }))
    };
}
