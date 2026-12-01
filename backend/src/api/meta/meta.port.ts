import type { ServerConfig } from '../../core/env.ts';
import type { MetaPort } from './meta.types.ts';

/** What createMetaPort is given by the composition root. */
export interface MetaPortDeps
{
    config: ServerConfig;
}

export function createMetaPort({ config }: MetaPortDeps): MetaPort
{
    return {
        info: () => ({ wire: 'nura-e2ee/v1', env: config.env })
    };
}
