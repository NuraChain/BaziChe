import type { DataSource } from 'typeorm';
import { getAddress, type Hex } from 'viem';
import { createNftReader } from '../../core/chain/nfts.ts';
import { createProfileSponsor, type ProfileSponsor } from '../../core/chain/sponsor.ts';
import type { ServerConfig } from '../../core/env.ts';
import type { createIdentityService } from '../auth/index.ts';
import type { createSocialService } from '../friends/index.ts';
import type { createAchieveService } from './achievements/achievements.service.ts';
import { avatarHashOf } from './profile.avatar.ts';
import { createChainProfiles } from './profile.chain-reader.ts';
import { recordValue } from './profile.chain.ts';
import { createProfileSponsorship } from './internal/profile.sponsor.ts';
import type { ChainPort } from './profile.types.ts';

/** What createChainPort is given by the composition root. */
export interface ChainPortDeps
{
    config: ServerConfig;
    identity: ReturnType<typeof createIdentityService>;
    social: ReturnType<typeof createSocialService>;
    achieve: ReturnType<typeof createAchieveService>;
    db: DataSource;
    sponsorChain?: ProfileSponsor;
}

/** Profile: a person's public page, achievements, avatar and handle, and their profile on chain: the port the routes call. */
export function createChainPort({ config, identity, social, achieve, db, sponsorChain }: ChainPortDeps): ChainPort
{
    const chain = createChainProfiles({
        rpcUrl: config.rpcUrl,
        registry: config.profileRegistry,
        lens: config.profileLens
    });

    /** What the reader's profile on the chain is asked to hold: what this server holds of them. */
    const profileWrite = async (userId: string) =>
    {
        const row = await identity.profileFor(userId);

        if (row === null || row.address === null)
        {
            return null;
        }

        const calls = await chain.publish({
            address: row.address,
            displayName: row.display_name,
            bio: row.bio,
            avatar: row.avatar ?? '',
            record: recordValue(await achieve.recordOf(row.handle))
        });

        return { owner: getAddress(row.address), calls };
    };

    const sponsorship = createProfileSponsorship(
        db,
        sponsorChain ?? createProfileSponsor({ rpcUrl: config.rpcUrl, chainId: config.chainId, registry: config.profileRegistry, sponsorKey: config.sponsorKey }),
        async (userId) =>
        {
            const write = await profileWrite(userId);
            const [call] = write?.calls ?? [];

            return write === null || call === undefined ? null : { owner: write.owner, to: getAddress(call.to), data: call.data as Hex };
        }
    );

    const nfts = createNftReader({ rpcUrl: config.rpcUrl, explorerApi: config.explorerApi });

    return {
        configured: chain.configured,
        registry: chain.registry,
        chainId: config.chainId,

        async profile(userId, lang)
        {
            const row = await identity.profileFor(userId);
            return row === null || row.address === null ? null : chain.profile(row.address, lang);
        },

        async person(handle, lang)
        {
            const subject = await social.personByHandle(handle);
            if (subject === null)
            {
                return undefined;
            }
            const row = await identity.profileFor(subject.id);
            const held = row === null || row.address === null ? null : await chain.profile(row.address, lang);
            if (held === null)
            {
                return null;
            }
            return {
                username: held.username,
                displayName: held.displayName,
                bio: held.bio,
                avatar: avatarHashOf(config.origin, held.avatar) === null ? '' : held.avatar
            };
        },

        async record(userId)
        {
            const row = await identity.profileFor(userId);
            return row === null ? '' : recordValue(await achieve.recordOf(row.handle));
        },

        publish: async (userId) => (await profileWrite(userId))?.calls ?? [],

        sponsor: (userId) => sponsorship.ask(userId),

        sponsored: (userId, input) => sponsorship.send(userId, input),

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
