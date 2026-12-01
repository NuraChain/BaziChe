import type { AdminPort } from '../admin.types.ts';
import type { AdminKit } from '../admin.port.ts';

/** The admin port's part for how invitations are doing. */
export function createAdminInvitesPort({ ableTo, inviteAdmin }: AdminKit): Pick<AdminPort, 'invites'>
{
    return {
        async invites(me)
        {
            return await ableTo(me, 'invites') === null ? null : await inviteAdmin.overview();
        }
    };
}
