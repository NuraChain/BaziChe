import { feature } from '@azerothjs/http/api';
import type { SessionGuard } from '../../core/http/auth.ts';
import { onlyAdmin } from '../../core/http/found.ts';
import {
    supportCreate,
    supportList,
    supportListQuery,
    supportRef,
    supportReply,
    supportThread,
    supportThreadQuery
} from './support.schema.ts';
import type { SupportPort } from './support.types.ts';

/** Support tickets, from the side of the person who opened them. The staff answer them through `/admin`. */
export function supportRoutes(ports: { support: SupportPort }, session: SessionGuard)
{
    return {
        support: feature('/support', [session], (routes) => ({
            mine: routes.get('/tickets', { query: supportListQuery, output: supportList },
                (ctx) => ports.support.mine(ctx.principal.userId, ctx.query)),
            open: routes.post('/tickets', { input: supportCreate, output: supportRef },
                async (ctx) => onlyAdmin(await ports.support.open(ctx.principal.userId, ctx.input))),
            thread: routes.get('/tickets/:id', { query: supportThreadQuery, output: supportThread },
                async (ctx) => onlyAdmin(await ports.support.thread(ctx.principal.userId, ctx.params.id, ctx.query.before))),
            reply: routes.post('/tickets/:id/replies', { input: supportReply, output: supportRef },
                async (ctx) => onlyAdmin(await ports.support.reply(ctx.principal.userId, ctx.params.id, ctx.input)))
        }))
    };
}
