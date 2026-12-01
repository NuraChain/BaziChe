import { NotFoundError } from '@azerothjs/http';
import { feature } from '@azerothjs/http/api';
import { offChain, type SessionGuard } from '../../core/http/auth.ts';
import { ack, langQuery } from '../../core/lib/wire.ts';
import type { MatchPort } from '../matches/matches.contract.ts';
import type { InvitePort } from '../invites/invites.contract.ts';
import { inviteVisitInput } from '../invites/invites.contract.ts';
import { inviteCard } from '../invites/invites.contract.ts';
import type { IdentityPort } from '../auth/auth.contract.ts';
import type { SocialPort } from '../friends/friends.contract.ts';
import { nftPage, nftQuery } from '../nfts/nfts.contract.ts';
import {
    achievementLadder,
    chainPerson,
    chainProfileState,
    chainPublish,
    ladderQuery,
    personRecord,
    profileSponsorAsk,
    profileSponsorInput,
    profileSponsored,
    publicPerson
} from './profile.schema.ts';
import type { ChainPort } from './profile.types.ts';

/** Profile: a person's public page, achievements, avatar and handle, and their profile on chain: the routes. */
export function profileRoutes(ports: { chain: ChainPort; identity: IdentityPort; invites: InvitePort; match: MatchPort; social: SocialPort }, session: SessionGuard)
{
    return {
        /**
         * The social graph, and the privacy that governs it.
         *
         * Every route is guarded at the FEATURE, because there is no such thing as a signed-out
         * view of somebody's relationships. `guard()` here rather than `routes.with()` on each
         * one means a route added later is protected by default instead of by remembering.
         */
        /**
         * The NuraProfile registry, which is the ecosystem's identity and not this product's.
         *
         * Read here rather than in the browser because the ABI is already on this side for the
         * write path, and two descriptions of one contract are two things to keep in step. The
         * transactions come back UNSENT: composing calldata is this half's job, sending it is the
         * wallet's, and nothing on this server ever holds a key that could sign one.
         */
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

                /** Who an invite link invites to. A link that no longer works is a page that is not there. */
                invite: routes.get('/invites/:code', { output: inviteCard }, (context) => ports.invites.card(context.params.code)),

                /** That a device opened a link: once a day, and never when its reader is the code's own owner. */
                visit: routes.post('/invites/:code/visit', { input: inviteVisitInput, output: ack }, async (context) =>
                {
                    const reader = await ports.identity.principal(context.request);

                    await ports.invites.visit(context.params.code, context.input.visitor, reader?.userId ?? null);

                    return { ok: true };
                }),

                face: routes.get('/people/:handle/face', { output: chainPerson, query: langQuery }, async (context) =>
                {
                    await shown(context.params.handle);
                    const face = await ports.chain.person(context.params.handle, context.query.lang ?? '');

                    return { configured: ports.chain.configured, ...(face === null || face === undefined ? {} : { profile: face }) };
                }),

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
            profile: routes.get('/profile', { output: chainProfileState, query: langQuery }, async (context) =>
            {
                if (context.principal.guest === true)
                {
                    return { configured: false, registry: '', chainId: '', record: '' };
                }

                const profile = await ports.chain.profile(context.principal.userId, context.query.lang ?? '');
                return {
                    configured: ports.chain.configured,
                    registry: ports.chain.registry,
                    chainId: ports.chain.chainId,
                    record: ports.chain.configured ? await ports.chain.record(context.principal.userId) : '',
                    ...(profile === null ? {} : { profile })
                };
            }),

            person: routes.get('/people/:handle', { output: chainPerson, query: langQuery }, async (context) =>
            {
                const face = await ports.chain.person(context.params.handle, context.query.lang ?? '');
                if (face === undefined)
                {
                    throw new NotFoundError('No account with that name.');
                }
                return { configured: ports.chain.configured, ...(face === null ? {} : { profile: face }) };
            }),

            publish: routes.post('/profile/publish', { output: chainPublish }, async (context) =>
            {
                offChain(context.principal);
                return { calls: await ports.chain.publish(context.principal.userId) };
            }),

            sponsor: routes.post('/profile/sponsor', { output: profileSponsorAsk }, (context) =>
            {
                offChain(context.principal);
                return ports.chain.sponsor(context.principal.userId);
            }),

            sponsored: routes.post('/profile/sponsor/send', { input: profileSponsorInput, output: profileSponsored }, (context) =>
            {
                offChain(context.principal);
                return ports.chain.sponsored(context.principal.userId, context.input);
            }),

            nfts: routes.get('/nfts', { output: nftPage, query: nftQuery }, (context) => context.principal.guest === true
                ? { configured: false, total: 0, items: [] }
                : ports.chain.nfts(
                    context.principal.userId,
                    Math.max(0, Number.parseInt(context.query.offset ?? '0', 10) || 0),
                    Math.min(48, Math.max(0, Number.parseInt(context.query.limit ?? '24', 10) || 0))
                ))
        }))
    };
}
