import { NotFoundError } from '@azerothjs/http';
import { feature } from '@azerothjs/http/api';
import type { SessionGuard } from '../../core/http/auth.ts';
import type { MatchPort } from '../matches/matches.contract.ts';
import type { IdentityPort } from '../auth/auth.contract.ts';
import type { SocialPort } from '../friends/friends.contract.ts';
import { nftPage, nftQuery } from '../nfts/nfts.contract.ts';
import { achievementLadder, ladderQuery, personRecord, publicPerson } from './profile.schema.ts';
import type { ChainPort } from './profile.types.ts';

/** Profile: a person's public page, achievements, avatar and handle, and the NFTs their wallet holds: the routes. */
export function profileRoutes(ports: { chain: ChainPort; identity: IdentityPort; match: MatchPort; social: SocialPort }, session: SessionGuard)
{
    return {
        /**
         * Profiles for somebody who has not connected a wallet, so a shared link opens for anyone.
         *
         * A public route publishes everything on it, so each read is the screen's and no more, and
         * every one asks `shown` first: a minor, a suspended account and a handle nobody holds are
         * one answer, the bytes of an account that does not exist.
         */
        public: feature('/public', (routes) =>
        {
            const shown = async (handle: string) =>
            {
                const person = await ports.social.shown(handle);

                if (person === null)
                {
                    throw new NotFoundError('No account with that name.');
                }

                return person;
            };

            return {
                person: routes.get('/people/:handle', { output: publicPerson }, (context) => shown(context.params.handle)),

                record: routes.get('/people/:handle/record', { output: personRecord }, async (context) =>
                {
                    await shown(context.params.handle);
                    const found = await ports.match.record(context.params.handle);

                    if (found === null)
                    {
                        throw new NotFoundError('No account with that name.');
                    }

                    return found;
                }),

                ladder: routes.get('/people/:handle/achievements/:family', { output: achievementLadder, query: ladderQuery }, async (context) =>
                {
                    await shown(context.params.handle);
                    const found = await ports.match.ladder(context.params.handle, context.query.game ?? null, context.params.family);

                    if (found === null)
                    {
                        throw new NotFoundError('No such achievements.');
                    }

                    return found;
                })
            };
        }),

        chain: feature('/chain', [session], (routes) => ({
            nfts: routes.get('/nfts', { output: nftPage, query: nftQuery }, (context) => ports.chain.nfts(
                context.principal.userId,
                Math.max(0, Number.parseInt(context.query.offset ?? '0', 10) || 0),
                Math.min(48, Math.max(0, Number.parseInt(context.query.limit ?? '24', 10) || 0))
            ))
        }))
    };
}
