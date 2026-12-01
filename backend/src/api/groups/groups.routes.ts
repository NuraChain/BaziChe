import { NotFoundError } from '@azerothjs/http';
import { feature } from '@azerothjs/http/api';
import type { SessionGuard } from '../../core/http/auth.ts';
import { ack, cursorQuery } from '../../core/lib/wire.ts';
import { personRef } from '../friends/friends.contract.ts';
import {
    groupAddable,
    groupAnswerInput,
    groupBanned,
    groupCreateInput,
    groupEditInput,
    groupLinkFace,
    groupLinkInput,
    groupLinks,
    groupList,
    groupLog,
    groupMembers,
    groupMembersQuery,
    groupMuteInput,
    groupReport,
    groupReportCloseInput,
    groupReports,
    groupReportsQuery,
    groupRequests,
    groupRoleInput,
    groupSummary,
    groupSwitchesInput
} from './groups.schema.ts';
import type { GroupPort } from './groups.types.ts';

/** Groups: group chats, their members, roles, links and reports: the routes. */
export function groupsRoutes(ports: { group: GroupPort }, session: SessionGuard)
{
    return {
        /**
         * Groups.
         *
         * Guarded at the feature, like the rest of the signed-in product. Reads are open to any
         * signed-in account - a group is discoverable, which is the whole point of the discover
         * list - and every write is authorised by the caller's membership row.
         *
         * Names in and out are slugs and handles. A group this account cannot see answers exactly
         * as one that does not exist.
         */
        groups: feature('/groups', [session], (routes) => ({
            mine: routes.get('/', { output: groupList }, async (context) => ({
                groups: await ports.group.mine(context.principal.userId)
            })),

            discover: routes.get('/discover', { output: groupList }, async (context) => ({
                groups: await ports.group.discover(context.principal.userId, 24)
            })),

            create: routes.post('/', { input: groupCreateInput, output: groupSummary },
                (context) => ports.group.create(context.principal.userId, context.input)),

            view: routes.get('/:slug', { output: groupSummary }, async (context) =>
            {
                const group = await ports.group.view(context.principal.userId, context.params.slug);
                if (group === null)
                {
                    throw new NotFoundError('No group there.');
                }
                return group;
            }),

            edit: routes.post('/:slug', { input: groupEditInput, output: groupSummary },
                (context) => ports.group.edit(context.principal.userId, context.params.slug, context.input)),

            join: routes.post('/:slug/join', { output: groupSummary },
                (context) => ports.group.join(context.principal.userId, context.params.slug)),

            /**
             * Leaving answers 204, not the group.
             *
             * There may be nothing left to answer with - the last member out takes the group with
             * them - and a shape that is sometimes a group and sometimes nothing is a shape every
             * caller has to branch on.
             */
            leave: routes.post('/:slug/leave', { output: ack }, async (context) =>
            {
                await ports.group.leave(context.principal.userId, context.params.slug);
                return { ok: true };
            }),

            add: routes.post('/:slug/members', { input: personRef, output: groupSummary },
                (context) => ports.group.add(context.principal.userId, context.params.slug, context.input.id)),

            remove: routes.post('/:slug/members/remove', { input: personRef, output: groupSummary },
                (context) => ports.group.remove(context.principal.userId, context.params.slug, context.input.id)),

            transfer: routes.post('/:slug/owner', { input: personRef, output: groupSummary },
                (context) => ports.group.transfer(context.principal.userId, context.params.slug, context.input.id)),

            permissions: routes.post('/:slug/permissions', { input: groupSwitchesInput, output: groupSummary },
                (context) => ports.group.permissions(context.principal.userId, context.params.slug, context.input)),

            role: routes.post('/:slug/role', { input: groupRoleInput, output: groupSummary },
                (context) => ports.group.role(context.principal.userId, context.params.slug, context.input)),

            ban: routes.post('/:slug/ban', { input: personRef, output: groupSummary },
                (context) => ports.group.ban(context.principal.userId, context.params.slug, context.input.id)),

            unban: routes.post('/:slug/unban', { input: personRef, output: groupSummary },
                (context) => ports.group.unban(context.principal.userId, context.params.slug, context.input.id)),

            mute: routes.post('/:slug/mute', { input: groupMuteInput, output: groupSummary },
                (context) => ports.group.mute(context.principal.userId, context.params.slug, context.input)),

            unmute: routes.post('/:slug/unmute', { input: personRef, output: groupSummary },
                (context) => ports.group.unmute(context.principal.userId, context.params.slug, context.input.id)),

            members: routes.get('/:slug/members', { output: groupMembers, query: groupMembersQuery },
                (context) => ports.group.members(context.principal.userId, context.params.slug, context.query.q, context.query.cursor)),

            /** The group's log, and a page that is not there to anybody it is not for. */
            log: routes.get('/:slug/log', { output: groupLog, query: cursorQuery }, async (context) =>
            {
                const log = await ports.group.log(context.principal.userId, context.params.slug, context.query.cursor);
                if (log === null)
                {
                    throw new NotFoundError('No group there.');
                }
                return log;
            }),

            banned: routes.get('/:slug/banned', { output: groupBanned }, async (context) =>
            {
                const kept = await ports.group.banned(context.principal.userId, context.params.slug);
                if (kept === null)
                {
                    throw new NotFoundError('No group there.');
                }
                return kept;
            }),

            addable: routes.get('/:slug/addable', { output: groupAddable }, async (context) =>
            {
                const offered = await ports.group.addable(context.principal.userId, context.params.slug);
                if (offered === null)
                {
                    throw new NotFoundError('No group there.');
                }
                return offered;
            }),

            links: routes.get('/:slug/links', { output: groupLinks }, async (context) =>
            {
                const links = await ports.group.links(context.principal.userId, context.params.slug);
                if (links === null)
                {
                    throw new NotFoundError('No group there.');
                }
                return links;
            }),

            makeLink: routes.post('/:slug/links', { input: groupLinkInput, output: groupLinks },
                (context) => ports.group.makeLink(context.principal.userId, context.params.slug, context.input)),

            revokeLink: routes.post('/:slug/links/:linkId/revoke', { output: groupLinks },
                (context) => ports.group.revokeLink(context.principal.userId, context.params.slug, context.params.linkId)),

            /** Who waits to be let in, and a page that is not there to anybody who may not answer. */
            requests: routes.get('/:slug/requests', { output: groupRequests }, async (context) =>
            {
                const waiting = await ports.group.requests(context.principal.userId, context.params.slug);
                if (waiting === null)
                {
                    throw new NotFoundError('No group there.');
                }
                return waiting;
            }),

            answer: routes.post('/:slug/requests/answer', { input: groupAnswerInput, output: groupSummary },
                (context) => ports.group.answer(context.principal.userId, context.params.slug, context.input)),

            withdraw: routes.post('/:slug/requests/withdraw', { output: groupSummary },
                (context) => ports.group.withdraw(context.principal.userId, context.params.slug)),

            /** The reports about lines in its room the reader may work, and a page that is not there to anybody else. */
            reports: routes.get('/:slug/reports', { output: groupReports, query: groupReportsQuery }, async (context) =>
            {
                const found = await ports.group.reports(context.principal.userId, context.params.slug, context.query);
                if (found === null)
                {
                    throw new NotFoundError('No group there.');
                }
                return found;
            }),

            closeReport: routes.post('/:slug/reports/:id/close', { input: groupReportCloseInput, output: groupReport }, async (context) =>
            {
                const closed = await ports.group.closeReport(context.principal.userId, context.params.slug, context.params.id, context.input.outcome);
                if (closed === null)
                {
                    throw new NotFoundError('No report there.');
                }
                return closed;
            })
        })),

        /**
         * A group's invitation link, opened by somebody signed in.
         *
         * Apart from `/groups`, because a token is not a slug and the group it opens may be one its
         * holder could not otherwise see. A link that no longer works answers in one way whatever ended it.
         */
        groupLinks: feature('/group-links', [session], (routes) => ({
            face: routes.get('/:token', { output: groupLinkFace },
                (context) => ports.group.byLink(context.principal.userId, context.params.token)),

            join: routes.post('/:token/join', { output: groupLinkFace },
                (context) => ports.group.joinByLink(context.principal.userId, context.params.token)),

            withdraw: routes.post('/:token/withdraw', { output: groupLinkFace },
                (context) => ports.group.withdrawByLink(context.principal.userId, context.params.token))
        }))
    };
}
