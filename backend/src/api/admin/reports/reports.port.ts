import type { AdminPort } from '../admin.types.ts';
import type { AdminKit } from '../admin.port.ts';

/** The admin port's part for the reports people file, read and reviewed. */
export function createAdminReportsPort({ ableTo, accounts, live, desk, reportOf }: AdminKit): Pick<AdminPort, 'reports' | 'reportsWaiting' | 'report' | 'reportVoice' | 'reportFile' | 'review'>
{
    return {
        async reports(me, query)
        {
            return await ableTo(me, 'reports') === null ? null : await desk.queue(query.status ?? 'received', query.cursor ?? null);
        },
        async reportsWaiting(me)
        {
            return await ableTo(me, 'reports') === null ? null : { count: await desk.waiting() };
        },
        async report(me, id)
        {
            return await ableTo(me, 'reports') === null ? null : await reportOf(id);
        },
        async reportVoice(me, id)
        {
            return await ableTo(me, 'reports') === null ? null : await desk.voiceOf(id);
        },
        async reportFile(me, id)
        {
            return await ableTo(me, 'reports') === null ? null : await desk.fileOf(id);
        },
        async review(me, id, input)
        {
            const actor = await ableTo(me, 'reports');
            const found = actor === null ? null : await desk.find(id);

            if (actor === null || found === null)
            {
                return null;
            }

            await accounts.reachable(actor, found.row.about_handle);

            if (await desk.review(actor, id, input.outcome, input.reason))
            {
                live?.socialChanged(found.row.by_id);
            }

            return await reportOf(id);
        }
    };
}
