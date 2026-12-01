import type { AdminPort } from '../admin.types.ts';
import type { AdminKit } from '../admin.port.ts';

/** The admin port's part for who is on the staff, in what role, and the log of what they did. */
export function createAdminStaffPort({ ableTo, team }: AdminKit): Pick<AdminPort, 'staff' | 'setStaff' | 'log'>
{
    return {
        async staff(me)
        {
            return await ableTo(me, 'staff') === null ? null : await team.list();
        },
        async setStaff(me, input)
        {
            const actor = await ableTo(me, 'staff');

            return actor === null ? null : await team.set(actor, input.handle, input.role, input.reason);
        },
        async log(me, query)
        {
            return await ableTo(me, 'log') === null
                ? null
                : await team.log({
                    ...(query.staff === undefined ? {} : { staff: query.staff }),
                    ...(query.person === undefined ? {} : { person: query.person }),
                    ...(query.kind === undefined ? {} : { kind: query.kind })
                }, query.cursor ?? null);
        }
    };
}
