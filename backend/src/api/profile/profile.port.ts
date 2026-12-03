import { createNftReader } from '../../core/chain/nfts.ts';
import type { ServerConfig } from '../../core/env.ts';
import type { createIdentityService } from '../auth/index.ts';
import type { ChainPort } from './profile.types.ts';

/** What createChainPort is given by the composition root. */
export interface ChainPortDeps
{
    config: ServerConfig;
    identity: ReturnType<typeof createIdentityService>;
}

/** Profile: the NFTs a person's wallet holds, read from the chain's explorer: the port the routes call. */
export function createChainPort({ config, identity }: ChainPortDeps): ChainPort
{
    const nfts = createNftReader({ rpcUrl: config.rpcUrl, explorerApi: config.explorerApi });

    return {
        async nfts(userId, offset, limit)
        {
            const row = await identity.profileFor(userId);
            if (!nfts.configured || row === null || row.address === null)
            {
                return { configured: nfts.configured, total: 0, items: [] };
            }
            const held = await nfts.holdings(row.address);
            const slice = held.slice(offset, offset + limit);
            const items = await Promise.all(slice.map(async (one) =>
            {
                const meta = await nfts.meta(one);
                return {
                    ...one,
                    name: meta.name,
                    image: meta.image === '' ? '' : `/api/nfts/image/${ one.contract }/${ one.tokenId }`
                };
            }));
            return { configured: true, total: held.length, items };
        },

        async nftImage(userId, contract, tokenId)
        {
            const row = await identity.profileFor(userId);
            if (!nfts.configured || row === null || row.address === null)
            {
                return null;
            }
            const wanted = contract.toLowerCase();
            const holding = (await nfts.holdings(row.address))
                .find((one) => one.contract.toLowerCase() === wanted && one.tokenId === tokenId);
            return holding === undefined ? null : nfts.image(holding);
        }
    };
}
