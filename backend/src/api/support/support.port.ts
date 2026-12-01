import type { DataSource } from 'typeorm';

import type { AbleTo } from '../../domains/admin/roles.ts';
import { createSupportService } from './support.service.ts';
import type { SupportPort } from './support.types.ts';

/** What createSupportPort is given by the composition root. */
export interface SupportPortDeps
{
    ableTo: AbleTo;
    db: DataSource;
}

/** The support port: people's own tickets, and the staff's queue behind the `support` ability. */
export function createSupportPort({ ableTo, db }: SupportPortDeps): SupportPort
{
    const tickets = createSupportService(db);

    return {
        mine: (me, query) => tickets.list(me, query),
        open: (me, input) => tickets.open(me, input),
        thread: (me, id, before) => tickets.thread(me, id, before),
        reply: (me, id, input) => tickets.change(id, me, input),
        queue: async (me, query) => await ableTo(me, 'support') === null ? null : tickets.list(null, query),
        read: async (me, id, before) => await ableTo(me, 'support') === null ? null : tickets.thread(null, id, before),
        async answer(me, id, input)
        {
            const actor = await ableTo(me, 'support');
            return actor === null ? null : tickets.change(id, actor, input);
        },
        async close(me, id)
        {
            const actor = await ableTo(me, 'support');
            return actor === null ? null : tickets.change(id, actor, null);
        }
    };
}
