import { NotFoundError } from '@azerothjs/http';
import { feature } from '@azerothjs/http/api';
import type { SessionGuard } from '../../core/http/auth.ts';
import { ack } from '../../core/lib/wire.ts';
import type { MatchPort } from '../matches/matches.contract.ts';
import { answerInput } from '../calls/calls.contract.ts';
import { ladderQuery, personRecord } from '../profile/profile.contract.ts';
import { achievementLadder } from '../profile/profile.contract.ts';
import { NAMES_MAX, PEOPLE_FOUND_MAX } from './friends.names.ts';
import {
    muteInput,
    namesQuery,
    peopleQuery,
    personList,
    personRef,
    personView,
    privacy,
    privacyInput,
    reportInput,
    reportList,
    reportResult,
    requestResult,
    socialGraph,
    suggestionList
} from './friends.schema.ts';
import type { SocialPort } from './friends.types.ts';

/** Friends: friendships, friend requests, blocks, mutes and reports of people: the routes. */
export function friendsRoutes(ports: { match: MatchPort; social: SocialPort }, session: SessionGuard)
{
    return {
        social: feature('/social', [session], (routes) => ({
            /** Everything about my own relationships: friends, both request directions, blocks, mutes. */
            graph: routes.get('/', { output: socialGraph }, (context) => ports.social.graph(context.principal.userId)),

            people: routes.get('/people', { output: personList }, async (context) => ({
                people: await ports.social.directory(context.principal.userId, 60)
            })),

            search: routes.get('/search', { output: personList, query: peopleQuery }, async (context) => ({
                people: await ports.social.search(context.principal.userId, context.query.q, PEOPLE_FOUND_MAX)
            })),

            /**
             * Names for a batch of handles, at most fifty: the display name, the bio and the hue a
             * screen needs to draw somebody it was only told the handle of. Deliberately no
             * presence and no relation - one request instead of one per unknown person, and
             * nothing in it a directory row does not already show.
             */
            names: routes.get('/names', { output: personList, query: namesQuery }, async (context) => ({
                people: await ports.social.names(context.query.handles.split(',').map((one) => one.trim()).filter(Boolean).slice(0, NAMES_MAX))
            })),

            suggestions: routes.get('/suggestions', { output: suggestionList }, async (context) => ({
                suggestions: await ports.social.suggestions(context.principal.userId, 20)
            })),

            /**
             * One profile, as this viewer may see it.
             *
             * By handle, because that is what the URL carries and what a person types. The answer
             * includes `refusal`, which is the server telling the client what it would do if the
             * client tried - so the compose box can be closed with a reason rather than open and
             * then rejected.
             */
            person: routes.get('/people/:handle', { output: personView }, async (context) =>
            {
                const view = await ports.social.view(context.principal.userId, context.params.handle);
                if (view === null)
                {
                    throw new NotFoundError('No account with that name.');
                }
                return view;
            }),

            /**
             * What somebody has played and what they have earned.
             *
             * Readable by any signed-in caller, like the person view beside it: discovery is public
             * in this product and a record is the aggregate a profile has always shown. The list of
             * individual games is NOT here - that is `/matches/history`, and it is a person's own.
             */
            record: routes.get('/people/:handle/record', { output: personRecord }, async (context) =>
            {
                const found = await ports.match.record(context.params.handle);

                if (found === null)
                {
                    throw new NotFoundError('No account with that name.');
                }

                return found;
            }),

            ladder: routes.get('/people/:handle/achievements/:family', { output: achievementLadder, query: ladderQuery }, async (context) =>
            {
                const found = await ports.match.ladder(context.params.handle, context.query.game ?? null, context.params.family);

                if (found === null)
                {
                    throw new NotFoundError('No such achievements.');
                }

                return found;
            }),

            request: routes.post('/requests', { input: personRef, output: requestResult },
                (context) => ports.social.sendRequest(context.principal.userId, context.input.id)),

            answer: routes.post('/requests/answer', { input: answerInput, output: ack },
                async (context) =>
                {
                    await ports.social.answerRequest(context.principal.userId, context.input.id, context.input.outcome);
                    return { ok: true };
                }),

            withdraw: routes.post('/requests/withdraw', { input: personRef, output: ack },
                async (context) =>
                {
                    await ports.social.withdrawRequest(context.principal.userId, context.input.id);
                    return { ok: true };
                }),

            unfriend: routes.post('/friends/remove', { input: personRef, output: ack },
                async (context) =>
                {
                    await ports.social.removeFriend(context.principal.userId, context.input.id);
                    return { ok: true };
                }),

            block: routes.post('/blocks', { input: personRef, output: ack },
                async (context) =>
                {
                    await ports.social.block(context.principal.userId, context.input.id);
                    return { ok: true };
                }),

            unblock: routes.post('/blocks/remove', { input: personRef, output: ack },
                async (context) =>
                {
                    await ports.social.unblock(context.principal.userId, context.input.id);
                    return { ok: true };
                }),

            /** One mute route for people, conversations and games. The subject kind is the argument. */
            mute: routes.post('/mutes', { input: muteInput, output: ack },
                async (context) =>
                {
                    await ports.social.setMute(context.principal.userId, context.input.kind, context.input.id, context.input.muted);
                    return { ok: true };
                }),

            report: routes.post('/reports', { input: reportInput, output: reportResult },
                async (context) => ({
                    id: await ports.social.report(
                        context.principal.userId,
                        context.input.id,
                        context.input.category,
                        context.input
                    )
                })),

            /** What I have reported, and where each one got to. Mine only - never anyone else's. */
            reports: routes.get('/reports', { output: reportList }, async (context) => ({
                reports: await ports.social.reports(context.principal.userId)
            })),

            privacy: routes.get('/privacy', { output: privacy },
                (context) => ports.social.privacy(context.principal.userId)),

            /**
             * Writes the two switches and answers with what was actually STORED.
             *
             * A minor asking for stranger messages gets `false` back, not an error and not a
             * silent success: the control then shows the truth on the next render rather than
             * lying until a reload.
             */
            setPrivacy: routes.post('/privacy', { input: privacyInput, output: privacy },
                (context) => ports.social.setPrivacy(context.principal.userId, context.input))
        }))
    };
}
