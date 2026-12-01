import type { ServerConfig } from '../../core/env.ts';
import type { MetaPort } from './meta.types.ts';

/** What createMetaPort is given by the composition root. */
export interface MetaPortDeps
{
    config: ServerConfig;
}

/** The meta port: what the server says of itself before a client decides anything. */
export function createMetaPort({ config }: MetaPortDeps): MetaPort
{
    return {
        info: () => ({ wire: 'nura-e2ee/v1', env: config.env })
    };
}
