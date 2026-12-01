import type { AdminPort } from '../admin.types.ts';
import type { AdminKit } from '../admin.port.ts';

/** The admin port's part for the site notice and the seasons. */
export function createAdminNoticesPort({ ableTo, live, notices, seasons }: AdminKit): Pick<AdminPort, 'notice' | 'putNotice' | 'endNotice' | 'seasons' | 'startSeason'>
{
    return {
        async notice(me)
        {
            return await ableTo(me, 'notice') === null ? null : await notices.standing();
        },
        async putNotice(me, input)
        {
            const actor = await ableTo(me, 'notice');

            if (actor === null)
            {
                return null;
            }

            const standing = await notices.put(actor, input);

            live?.catalogueChanged();

            return standing;
        },
        async endNotice(me, input)
        {
            const actor = await ableTo(me, 'notice');

            if (actor === null)
            {
                return null;
            }

            const standing = await notices.end(actor, input.id, input.reason);

            live?.catalogueChanged();

            return standing;
        },
        async seasons(me)
        {
            return await ableTo(me, 'seasons') === null ? null : await seasons.read();
        },
        async startSeason(me, input)
        {
            const actor = await ableTo(me, 'seasons');

            return actor === null ? null : await seasons.start(actor, input);
        }
    };
}
