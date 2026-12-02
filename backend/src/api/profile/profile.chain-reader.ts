import { isAddress, type Address } from 'viem';

import { callsFor, LENS_ABI, RECORD_KEY, REGISTRY_ABI, type ProfileFields } from './profile.chain.ts';
import type { ChainCall, ChainProfile } from './profile.types.ts';
import { boundedClient, reached } from '../../core/chain/rpc.ts';

/*
 * Reading the registry over the server's rpc, apart from profile.chain.ts: `reached` turns a dropped
 * rpc into a server error, and the browser takes profile.chain.ts through the contract.
 */

export interface ChainSettings
{
    rpcUrl: string;

    /** The ERC-1967 proxy. The implementation's address is not a thing any caller ever uses. */
    registry: string;

    lens: string;
}

export interface ChainProfiles
{
    readonly configured: boolean;
    readonly registry: string;

    profile(address: string, lang: string): Promise<ChainProfile | null>;

    publish(input: { address: string } & ProfileFields): Promise<ChainCall[]>;
}

/**
 * Reading the registry, and composing the writes somebody else signs.
 *
 * Unconfigured is an ordinary state, not a failure: with no rpc url or no addresses the product
 * simply has no chain half and says so. What it never
 * does is answer "no profile" for a read it could not make - a dropped rpc throws and the page
 * renders the failure, because "nobody has one" and "I could not ask" are different answers.
 *
 * Nothing here signs. `publish` returns calldata for the browser to hand its wallet, which is
 * what keeps this server free of a key that could write to anybody's profile.
 */
export function createChainProfiles(settings: ChainSettings): ChainProfiles
{
    const configured = settings.rpcUrl !== '' && isAddress(settings.registry) && isAddress(settings.lens);
    const registry = settings.registry as Address;
    const lens = settings.lens as Address;

    return {
        configured,
        registry: configured ? registry : '',

        async profile(address, lang)
        {
            if (!configured || !isAddress(address))
            {
                return null;
            }

            const chain = boundedClient(settings.rpcUrl);
            const view = await reached(chain.readContract({
                address: lens,
                abi: LENS_ABI,
                functionName: 'getProfile',
                args: [address, lang]
            }));

            // The lens answers an empty view rather than reverting for an address that has never
            // created one, so id zero IS the answer and not an error to translate.
            if (view.id === 0n)
            {
                return null;
            }

            const record = await reached(chain.readContract({
                address: registry,
                abi: REGISTRY_ABI,
                functionName: 'getField',
                args: [view.id, RECORD_KEY]
            }));

            return {
                id: view.id.toString(),
                owner: view.owner,
                username: view.username,
                displayName: view.displayName,
                bio: view.bio,
                avatar: view.avatar,
                cover: view.cover,
                location: view.location,
                jobTitle: view.jobTitle,
                company: view.company,
                record,
                updatedAt: new Date(Number(view.updatedAt) * 1000).toISOString()
            };
        },

        async publish(input)
        {
            if (!configured || !isAddress(input.address))
            {
                return [];
            }

            const profileId = await reached(boundedClient(settings.rpcUrl).readContract({
                address: registry,
                abi: REGISTRY_ABI,
                functionName: 'profileIdOf',
                args: [input.address]
            }));

            return callsFor(registry, profileId, input);
        }
    };
}
