import { NotFoundError, ValidationError } from '@azerothjs/http';
import type { ServerConfig } from '../../core/env.ts';
import type { PersonSummary } from '../friends/friends.contract.ts';
import type { WriteListener } from '../../core/realtime/live.ts';
import type { createCallService } from '../../domains/call/service.ts';
import type { createIdentityService } from '../auth/auth.service.ts';
import type { maySeeOnline } from '../friends/friends.policy.ts';
import type { PersonRow, createSocialService } from '../friends/friends.service.ts';
import type { Notification } from '../notifications/notifications.types.ts';
import { avatarHashOf } from '../profile/profile.avatar.ts';
import { saidOf } from './groups.reports.ts';
import { LINK_HOURS, LINK_USES, MUTE_HOURS, mayIn } from './groups.roles.ts';
import { refused as refusedInGroup, switchesOf, type GroupRow, type LinkRow, type ReportCopyRow, type createGroupService } from './groups.service.ts';
import type { GroupPort, GroupSummary } from './groups.types.ts';

/** What createGroupPort is given by the composition root. */
export interface GroupPortDeps
{
    group: ReturnType<typeof createGroupService>;
    social: ReturnType<typeof createSocialService>;
    announce: (row: GroupRow, actor: string | null, what: 'created' | 'joined' | 'left' | 'removed' | 'renamed' | 'owner' | 'closed' | 'opened' | 'photo' | 'pinned', params: Record<string, string>) => Promise<void>;
    live?: WriteListener;
    ring: (row: GroupRow, ...also: string[]) => Promise<void>;
    seenBy: (viewer: PersonRow, row: PersonRow, relation: Parameters<typeof maySeeOnline>[2]) => PersonSummary;
    courtesy: (what: string, run: () => Promise<void>) => Promise<void>;
    tell: (input: { userId: string; kind: Notification['kind']; actorId: string | null; ref: Record<string, string>; dedupeKey: string; }) => Promise<void>;
    config: ServerConfig;
    identity: ReturnType<typeof createIdentityService>;
    retract: (userId: string, kind: Notification['kind'], dedupeKey: string) => Promise<void>;
    calls: ReturnType<typeof createCallService>;
}

/** Groups: group chats, their members, roles, links and reports: the port the routes call. */
export function createGroupPort({ group, social, announce, live, ring, seenBy, courtesy, tell, config, identity, retract, calls }: GroupPortDeps): GroupPort
{
    const asGroup = (row: GroupRow) =>
    {
        const summary: GroupSummary = {
            id: row.slug,
            slug: row.slug,
            name: row.name,
            blurb: row.blurb,
            crest: row.crest,
            hue: row.hue,
            privacy: row.privacy,
            switches: switchesOf(row),
            approval: row.approval,
            owner: row.owner ?? '',
            faces: row.faces,
            memberCount: row.member_count,
            createdAt: row.created_at.toISOString()
        };
        if (row.photo !== null)
        {
            summary.photo = row.photo;
        }
        if (row.game !== null)
        {
            summary.game = row.game;
        }
        if (row.requested)
        {
            summary.requested = true;
        }
        if (row.role !== null)
        {
            summary.role = row.role;

            if (row.role === 'admin' && row.rights !== null)
            {
                summary.rights = row.rights;
            }
            if (row.muted)
            {
                summary.muted = row.muted_until === null ? {} : { until: row.muted_until.toISOString() };
            }
            if (mayIn({ role: row.role, rights: row.rights }, switchesOf(row), 'approve'))
            {
                summary.requests = row.request_count;
            }
            if (mayIn({ role: row.role, rights: row.rights }, switchesOf(row), 'reports'))
            {
                summary.reports = row.report_count;
            }

            // Only a member is given the thread. A non-member holding the id could not read it -
            // `mustBeMember` sees to that - but an id it has no use for is an id it should not
            // have been sent.
            if (row.conversation_id !== null)
            {
                summary.conversationId = row.conversation_id;
            }
        }
        return summary;
    };

    const mustSee = async (me: string, slug: string) =>
    {
        const found = await group.bySlug(me, slug);
        if (found === null)
        {
            throw new NotFoundError('No group there.');
        }
        return found;
    };

    const reread = async (me: string, groupId: string) =>
    {
        const found = await group.byId(me, groupId);
        if (found === null)
        {
            throw new NotFoundError('No group there.');
        }
        return found;
    };

    const someone = async (handle: string) =>
    {
        const other = await social.personByHandle(handle);
        if (other === null)
        {
            throw new NotFoundError('No account with that name.');
        }
        return other;
    };

    /** A group's picture: one uploaded to this server, by the address it was given, or a refusal. */
    const pictureOf = async (link: string) =>
    {
        const hash = avatarHashOf(config.origin, link);
        if (hash === null || await identity.avatar(hash) === null)
        {
            throw refusedInGroup('group-picture', 'That picture was not uploaded here.');
        }
        return link;
    };

    /** A link as its makers see it, with the address to share on this server. */
    const asLink = (row: LinkRow) => ({
        id: row.id,
        link: `${ config.origin }/app/g/${ row.token }`,
        ...(row.by === null ? {} : { by: row.by }),
        at: row.created_at.toISOString(),
        ...(row.expires_at === null ? {} : { ends: row.expires_at.toISOString() }),
        ...(row.max_uses === null ? {} : { most: row.max_uses }),
        uses: row.uses,
        approval: row.approval,
        ...(row.revoked_at === null ? {} : { revoked: row.revoked_at.toISOString() }),
        live: row.live
    });

    /** Somebody asked to join: everybody who may answer is told, and rung with the asker. */
    const askedToJoin = (row: GroupRow, asker: string) => courtesy('group request notices', async () =>
    {
        const approvers = (await group.approvers(row.id)).filter((id) => id !== asker);

        for (const approver of approvers)
        {
            await tell({
                userId: approver,
                kind: 'group-request',
                actorId: asker,
                ref: { groupId: row.slug },
                dedupeKey: `group-request:${ row.id }`
            });
        }
        live?.socialChanged(asker, ...approvers);
    });

    /** A copy closed: whoever has no open copy left to read is no longer told of one, and every reader's count is rung. */
    const quietedReports = (groupId: string) => courtesy('group report notices', async () =>
    {
        const load = await group.reportLoad(groupId);

        for (const one of load.filter((row) => row.open === 0))
        {
            await retract(one.user_id, 'group-report', `group-report:${ groupId }`);
        }
        live?.socialChanged(...load.map((row) => row.user_id));
    });

    /** A queue of requests that has emptied takes back what told the staff of it. */
    const quieted = (row: GroupRow, left: number) => left > 0 ? Promise.resolve() : courtesy('group request notices', async () =>
    {
        for (const approver of await group.approvers(row.id))
        {
            await retract(approver, 'group-request', `group-request:${ row.id }`);
        }
    });

    /** Somebody a group was handed to is told whose it was. */
    const toldOwner = (row: GroupRow, from: string, to: string) => courtesy('group owner notice', () => tell({
        userId: to,
        kind: 'group-owner',
        actorId: from,
        ref: { groupId: row.slug },
        dedupeKey: `group-owner:${ row.id }`
    }));

    /** Somebody added to a group is told, as an addition always was. */
    const toldAdded = (row: GroupRow, actor: string, otherId: string) => courtesy('group added notice', () => tell({
        userId: otherId,
        kind: 'group-added',
        actorId: actor,
        ref: { groupId: row.slug },
        dedupeKey: `group:${ row.id }`
    }));

    /** Somebody kept quiet in a group is held in its voice chat too, and its room carries them no more. */
    const quietInVoiceChat = (room: string | null, userId: string) => courtesy('voice chat', async () =>
    {
        const held = room === null ? null : await calls.quieted(room, userId);

        if (held !== null)
        {
            live?.callChanged(held, [userId]);
        }
    });

    /**
     * Whoever is no longer in a group is no longer in its voice chat, and its room lets go of them:
     * after leaving it, being taken out of it and being banned from it.
     */
    const outOfVoiceChat = (room: string | null, ...userIds: string[]) => courtesy('voice chat', async () =>
    {
        const left = room === null ? null : await calls.outOf(room, userIds);

        if (left !== null && room !== null)
        {
            live?.callChanged(left, userIds);
            live?.voiceChatChanged(room);
        }
    });

    /**
     * A person, with what the viewer may not know REMOVED rather than flagged.
     *
     * `lastSeenAt` is the only field privacy touches today, and it is omitted - not nulled, not
     * sent with a "don't show this" flag - because a payload the client has to be trusted to
     * filter is a payload one component forgets to filter. If it is not in the JSON, no render
     * path can leak it.
     */
    /** Copies of reports as the group's staff are shown them: the person reported, what was said, never who filed it. */
    const copiesFor = async (me: string, rows: ReportCopyRow[]) =>
    {
        const viewer = await social.person(me);
        const people = new Map((await social.peopleOf(rows.map((row) => row.against))).map((row) => [row.id, row]));
        const friends = new Set((await social.friends(me)).map((row) => row.id));

        return rows.flatMap((row) =>
        {
            const person = people.get(row.against);

            return person === undefined || viewer === null
                ? []
                : [{
                    id: row.id,
                    person: seenBy(viewer, person, friends.has(person.id) ? 'friend' : 'none'),
                    category: row.category,
                    at: row.created_at.toISOString(),
                    state: row.state,
                    said: saidOf(row.disclosed),
                    ...(row.line === null ? {} : { line: row.line }),
                    ...(row.closed_by === null ? {} : { closedBy: row.closed_by }),
                    ...(row.closed_at === null ? {} : { closedAt: row.closed_at.toISOString() })
                }];
        });
    };

    return {
        async mine(me)
        {
            return (await group.mine(me)).map(asGroup);
        },

        async discover(me, limit)
        {
            return (await group.discover(me, limit)).map(asGroup);
        },

        async view(me, slug)
        {
            const found = await group.bySlug(me, slug);
            return found === null ? null : asGroup(found);
        },

        async create(me, input)
        {
            const photo = input.photo === undefined || input.photo === '' ? null : await pictureOf(input.photo);
            const first: string[] = [];

            for (const handle of new Set(input.members ?? []))
            {
                const other = await social.personByHandle(handle);
                if (other !== null)
                {
                    first.push(other.id);
                }
            }

            const made = await group.create(me, {
                name: input.name,
                blurb: input.blurb,
                crest: input.crest,
                hue: input.hue,
                game: input.game === '' ? null : input.game,
                privacy: input.privacy,
                photo,
                ...(input.switches === undefined ? {} : { switches: input.switches }),
                ...(input.approval === undefined ? {} : { approval: input.approval }),
                members: first
            });

            await announce(made.row, me, 'created', {});
            for (const other of made.seated)
            {
                await toldAdded(made.row, me, other);
            }
            live?.socialChanged(me, ...made.seated);
            return asGroup(made.row);
        },

        async edit(me, slug, input)
        {
            const before = await mustSee(me, slug);
            const photo = input.photo === undefined ? undefined : (input.photo === '' ? null : await pictureOf(input.photo));
            const after = await group.update(me, before.id, {
                name: input.name,
                blurb: input.blurb,
                crest: input.crest,
                game: input.game === '' ? null : input.game,
                privacy: input.privacy,
                ...(photo === undefined ? {} : { photo })
            });

            // A door closing is not something to change behind somebody's back. The same
            // argument the expiry lines are written for: a member who does not know cannot tell
            // "we went private" from "nobody is joining any more".
            if (after.privacy !== before.privacy)
            {
                await announce(after, me, after.privacy === 'private' ? 'closed' : 'opened', {});
            }

            if (after.name !== before.name)
            {
                await announce(after, me, 'renamed', { name: after.name });
            }

            if (after.photo !== null && after.photo !== before.photo)
            {
                await announce(after, me, 'photo', {});
            }
            await ring(after);
            return asGroup(after);
        },

        async join(me, slug)
        {
            const found = await mustSee(me, slug);
            const came = await group.join(me, found.id);

            const after = await reread(me, found.id);
            if (came === 'joined')
            {
                await announce(after, me, 'joined', {});
                await ring(after);
            }
            if (came === 'requested')
            {
                await askedToJoin(after, me);
            }
            return asGroup(after);
        },

        async leave(me, slug)
        {
            const found = await mustSee(me, slug);
            const members = await group.memberIds(found.id);

            // The line goes in BEFORE the seat does, or it is written into a thread this
            // account has just been removed from - and a conversation it can no longer read.
            await announce(found, me, 'left', {});
            const outcome = await group.leave(me, found.id);
            await outOfVoiceChat(found.conversation_id, me);

            if (outcome.newOwner !== null)
            {
                await announce(found, null, 'owner', { who: outcome.newOwner });
            }
            if (outcome.heirId !== null)
            {
                await toldOwner(found, me, outcome.heirId);
            }
            if (found.conversation_id !== null)
            {
                live?.chatChanged(found.conversation_id, me);
            }
            live?.socialChanged(...members);
            return null;
        },

        async add(me, slug, handle)
        {
            const found = await mustSee(me, slug);
            const other = await someone(handle);

            const arrived = await group.add(me, found.id, other.id);
            const after = await reread(me, found.id);

            if (arrived)
            {
                await announce(after, me, 'joined', { who: other.handle });
                await toldAdded(after, me, other.id);
                await ring(after, other.id);
            }
            return asGroup(after);
        },

        async remove(me, slug, handle)
        {
            const found = await mustSee(me, slug);
            const other = await someone(handle);

            const removed = await group.remove(me, found.id, other.id);
            const after = await reread(me, found.id);

            if (removed)
            {
                await outOfVoiceChat(after.conversation_id, other.id);
                await announce(after, me, 'removed', { who: other.handle });
                await ring(after, other.id);
            }
            return asGroup(after);
        },

        async transfer(me, slug, handle)
        {
            const found = await mustSee(me, slug);
            const other = await someone(handle);

            const handed = await group.transfer(me, found.id, other.id);
            const after = await reread(me, found.id);

            if (handed.changed)
            {
                await announce(after, me, 'owner', { who: other.handle });
                await toldOwner(after, me, other.id);
                await ring(after);
            }
            return asGroup(after);
        },

        async permissions(me, slug, input)
        {
            const found = await mustSee(me, slug);
            const set = await group.setSwitches(me, found.id, input.switches, input.approval);
            const after = await reread(me, found.id);

            if (set.changed)
            {
                await ring(after);
            }
            return asGroup(after);
        },

        async role(me, slug, input)
        {
            const found = await mustSee(me, slug);
            const other = await someone(input.id);

            const set = await group.setRole(me, found.id, other.id, input.role, input.rights ?? []);
            const after = await reread(me, found.id);

            if (set.changed)
            {
                await ring(after, other.id);
            }
            return asGroup(after);
        },

        async ban(me, slug, handle)
        {
            const found = await mustSee(me, slug);
            const other = await someone(handle);

            const kept = await group.ban(me, found.id, other.id);
            const after = await reread(me, found.id);

            if (kept.changed)
            {
                if (kept.wasMember)
                {
                    await outOfVoiceChat(after.conversation_id, other.id);
                    await announce(after, me, 'removed', { who: other.handle });
                }
                await ring(after, other.id);
            }
            return asGroup(after);
        },

        async unban(me, slug, handle)
        {
            const found = await mustSee(me, slug);
            const other = await someone(handle);

            const lifted = await group.unban(me, found.id, other.id);
            const after = await reread(me, found.id);

            if (lifted.changed)
            {
                await ring(after, other.id);
            }
            return asGroup(after);
        },

        async mute(me, slug, input)
        {
            if (input.hours !== undefined && !(MUTE_HOURS as readonly number[]).includes(input.hours))
            {
                throw new ValidationError({ hours: 'An hour, a day or a week.' }, 'That is not how long a mute lasts.');
            }

            const found = await mustSee(me, slug);
            const other = await someone(input.id);

            const set = await group.mute(me, found.id, other.id, input.hours ?? null);
            const after = await reread(me, found.id);

            if (set.changed)
            {
                await quietInVoiceChat(after.conversation_id, other.id);
                await ring(after, other.id);
            }
            return asGroup(after);
        },

        async unmute(me, slug, handle)
        {
            const found = await mustSee(me, slug);
            const other = await someone(handle);

            const lifted = await group.unmute(me, found.id, other.id);
            const after = await reread(me, found.id);

            if (lifted.changed)
            {
                await ring(after, other.id);
            }
            return asGroup(after);
        },

        async members(me, slug, asked, cursor)
        {
            const found = await mustSee(me, slug);
            const page = await group.members(me, found.id, asked, cursor);

            const viewer = await social.person(me);
            const people = new Map((await social.peopleOf(page.rows.map((row) => row.user_id))).map((row) => [row.id, row]));
            const friends = new Set((await social.friends(me)).map((row) => row.id));
            const staff = found.role !== null && found.role !== 'member';

            return {
                members: page.rows.flatMap((row) =>
                {
                    const person = people.get(row.user_id);
                    if (person === undefined || viewer === null)
                    {
                        return [];
                    }

                    return [{
                        person: seenBy(viewer, person, friends.has(person.id) ? 'friend' : 'none'),
                        role: row.role,
                        ...(row.role === 'admin' && row.rights !== null ? { rights: row.rights } : {}),
                        joinedAt: row.joined_at.toISOString(),
                        ...(staff && row.muted ? { muted: row.muted_until === null ? {} : { until: row.muted_until.toISOString() } } : {})
                    }];
                }),
                ...(page.cursor === undefined ? {} : { cursor: page.cursor }),
                count: page.count
            };
        },

        async log(me, slug, cursor)
        {
            const found = await mustSee(me, slug);
            const page = await group.log(me, found.id, cursor);

            if (page === null)
            {
                return null;
            }

            return {
                rows: page.rows.map((row) => ({
                    id: row.id,
                    at: row.created_at.toISOString(),
                    kind: row.kind,
                    ...(row.actor_handle === null ? {} : { actor: row.actor_handle }),
                    ...(row.actor_role === null ? {} : { actorRole: row.actor_role }),
                    ...(row.person_handle === null ? {} : { person: row.person_handle }),
                    details: row.details
                })),
                ...(page.cursor === undefined ? {} : { cursor: page.cursor })
            };
        },

        async banned(me, slug)
        {
            const found = await mustSee(me, slug);
            const rows = await group.banned(me, found.id);

            if (rows === null)
            {
                return null;
            }

            const viewer = await social.person(me);
            const people = new Map((await social.peopleOf(rows.map((row) => row.user_id))).map((row) => [row.id, row]));

            return {
                people: rows.flatMap((row) =>
                {
                    const person = people.get(row.user_id);
                    return person === undefined || viewer === null ? [] : [{ person: seenBy(viewer, person, 'none'), at: row.created_at.toISOString() }];
                })
            };
        },

        async addable(me, slug)
        {
            const found = await mustSee(me, slug);
            const ids = await group.addable(me, found.id);

            if (ids === null)
            {
                return null;
            }

            const viewer = await social.person(me);
            const people = new Map((await social.peopleOf(ids)).map((row) => [row.id, row]));

            return {
                people: ids.flatMap((id) =>
                {
                    const person = people.get(id);
                    return person === undefined || viewer === null ? [] : [seenBy(viewer, person, 'friend')];
                })
            };
        },

        async links(me, slug)
        {
            const found = await mustSee(me, slug);
            const rows = await group.links(me, found.id);
            return rows === null ? null : { links: rows.map(asLink) };
        },

        async makeLink(me, slug, input)
        {
            if (input.hours !== undefined && !(LINK_HOURS as readonly number[]).includes(input.hours))
            {
                throw new ValidationError({ hours: 'An hour, a day or a week.' }, 'That is not how long a link works.');
            }
            if (input.uses !== undefined && !(LINK_USES as readonly number[]).includes(input.uses))
            {
                throw new ValidationError({ uses: 'Once, ten times or a hundred.' }, 'That is not how often a link can be used.');
            }

            const found = await mustSee(me, slug);
            const made = await group.makeLink(me, found.id, { hours: input.hours ?? null, uses: input.uses ?? null, approval: input.approval });
            const links = ((await group.links(me, found.id)) ?? []).map(asLink);

            // The one just made leads, so the page shows the address it asked for, whoever made another meanwhile.
            return { links: [...links.filter((one) => one.id === made), ...links.filter((one) => one.id !== made)] };
        },

        async revokeLink(me, slug, id)
        {
            const found = await mustSee(me, slug);
            await group.revokeLink(me, found.id, id);
            return { links: ((await group.links(me, found.id)) ?? []).map(asLink) };
        },

        async byLink(me, token)
        {
            const found = await group.byLink(me, token);
            if (found === null)
            {
                throw refusedInGroup('group-link', 'That invite link no longer works.');
            }
            return { group: asGroup(found.row), can: found.can };
        },

        async joinByLink(me, token)
        {
            const { row, came } = await group.joinByLink(me, token);

            if (came === 'joined')
            {
                await announce(row, me, 'joined', {});
                await ring(row);
            }
            if (came === 'requested')
            {
                await askedToJoin(row, me);
            }
            return { group: asGroup(row), can: came === 'requested' ? 'requested' : 'member' };
        },

        async withdrawByLink(me, token)
        {
            const found = await group.byLink(me, token);
            if (found === null)
            {
                throw refusedInGroup('group-link', 'That invite link no longer works.');
            }

            const taken = await group.withdraw(me, found.row.id);
            if (taken.changed)
            {
                await quieted(found.row, taken.left);
                await ring(found.row, me);
            }

            const after = await group.byLink(me, token);
            if (after === null)
            {
                throw refusedInGroup('group-link', 'That invite link no longer works.');
            }
            return { group: asGroup(after.row), can: after.can };
        },

        async requests(me, slug)
        {
            const found = await mustSee(me, slug);
            const rows = await group.requests(me, found.id);
            if (rows === null)
            {
                return null;
            }

            const viewer = await social.person(me);
            const people = new Map((await social.peopleOf(rows.map((row) => row.user_id))).map((row) => [row.id, row]));
            const friends = new Set((await social.friends(me)).map((row) => row.id));

            return {
                requests: rows.flatMap((row) =>
                {
                    const person = people.get(row.user_id);
                    return person === undefined || viewer === null
                        ? []
                        : [{ person: seenBy(viewer, person, friends.has(person.id) ? 'friend' : 'none'), at: row.created_at.toISOString(), byLink: row.by_link }];
                })
            };
        },

        async reports(me, slug, query)
        {
            const found = await mustSee(me, slug);
            const page = await group.reports(me, found.id, query.list ?? 'open', query.cursor);

            if (page === null)
            {
                return null;
            }
            return { reports: await copiesFor(me, page.rows), ...(page.cursor === undefined ? {} : { cursor: page.cursor }) };
        },

        async closeReport(me, slug, id, outcome)
        {
            const found = await mustSee(me, slug);
            const closed = await group.closeReport(me, found.id, id, outcome);

            if (closed === null)
            {
                return null;
            }
            if (closed.changed)
            {
                await quietedReports(found.id);
            }
            return (await copiesFor(me, [closed.row]))[0] ?? null;
        },

        async answer(me, slug, input)
        {
            const found = await mustSee(me, slug);
            const other = await someone(input.id);

            const answered = await group.answer(me, found.id, other.id, input.approve);
            const after = await reread(me, found.id);

            if (answered.changed)
            {
                if (answered.seated)
                {
                    await announce(after, me, 'joined', { who: other.handle });
                    await courtesy('group approved notice', () => tell({
                        userId: other.id,
                        kind: 'group-approved',
                        actorId: me,
                        ref: { groupId: after.slug },
                        dedupeKey: `group-approved:${ after.id }`
                    }));
                }
                await quieted(after, answered.left);
                await ring(after, other.id);
            }
            return asGroup(after);
        },

        async withdraw(me, slug)
        {
            const found = await mustSee(me, slug);
            const taken = await group.withdraw(me, found.id);
            const after = await reread(me, found.id);

            if (taken.changed)
            {
                await quieted(after, taken.left);
                await ring(after, me);
            }
            return asGroup(after);
        }
    };
}
