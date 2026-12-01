import { feature } from '@azerothjs/http/api';
import { serverInfo } from './meta.schema.ts';
import type { MetaPort } from './meta.types.ts';

/** What a client asks before anything else: unguarded, and deliberately tiny. */
export function metaRoutes(ports: { meta: MetaPort })
{
    return {
        meta: feature('/meta', (routes) => ({
            /**
             * What the client needs before it can decide anything: the wire version it must
             * speak. Deliberately unguarded and deliberately tiny.
             */
            info: routes.get('/', { output: serverInfo }, () => ports.meta.info())
        }))
    };
}
