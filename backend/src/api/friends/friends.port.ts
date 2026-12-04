import { ForbiddenError, NotFoundError } from '@azerothjs/http';
import type { WriteListener } from '../../core/realtime/live.ts';
import { discloses, type createFranking } from '../chat/index.ts';
import type { createChatService } from '../chat/index.ts';
import type { createGroupService } from '../groups/index.ts';
import type { createParties } from '../tables/tables.contract.ts';
import { worn } from '../shop/shop.contract.ts';
import type { Notification } from '../notifications/notifications.contract.ts';
import type { maySeeOnline } from './friends.policy.ts';
import type { PersonRow, createSocialService } from './friends.service.ts';
import type { PersonSummary, SocialPort } from './friends.types.ts';

/** What createSocialPort is given by the composition root. */
export interface SocialPortDeps
{
    social: ReturnType<typeof createSocialService>;
    seenBy: (viewer: PersonRow, row: PersonRow, relation: Parameters<typeof maySeeOnline>[2]) => PersonSummary;
    tell: (input: { userId: string; kind: Notification['kind']; actorId: string | null; ref: Record<string, string>; dedupeKey: string; }) => Promise<void>;
    retract: (userId: string, kind: Notification['kind'], dedupeKey: string) => Promise<void>;
    live?: WriteListener;
    courtesy: (what: string, run: () => Promise<void>) => Promise<void>;
    party: ReturnType<typeof createParties>;
    recall: (userId: string) => Promise<void>;
    chat: ReturnType<typeof createChatService>;
    franking: ReturnType<typeof createFranking>;
    group: ReturnType<typeof createGroupService>;
}

/** Friends: friendships, friend requests, blocks, mutes and reports of people: the port the routes call. */
export function createSocialPort({ social, seenBy, tell, retract, live, courtesy, party, recall, chat, franking, group }: SocialPortDeps): SocialPort
{
    /**
     * A handle, as the uuid the tables are keyed on.
     *
     * Every person-taking route goes through here, so "the wire speaks handles" is one
     * translation at the edge rather than a rule each route is trusted to remember.
     */
    const mustResolve = async (handle: string) =>
    {
        const row = await social.personByHandle(handle);
        if (row === null)
        {
            throw new NotFoundError('No account with that name.');
        }
        return row.id;
    };

    /**
     * One request, carrying the person on the OTHER end of it.
     *
     * Which end that is depends on the direction: the sender of an incoming request, the recipient
     * of an outgoing one. A request whose counterparty cannot be read - suspended between the two
     * queries - keeps the handles and carries a person built from them, because a request the
     * reader cannot render is a request they cannot answer.
     */
    const asRequest = (
        row: { id: string; from_user: string; to_user: string; created_at: Date },
        handles: Map<string, string>,
        viewer: PersonRow,
        people: Map<string, PersonRow>,
        direction: 'incoming' | 'outgoing'
    ) =>
    {
        const otherId = direction === 'incoming' ? row.from_user : row.to_user;
        const other = people.get(otherId);
        const handle = handles.get(otherId) ?? '';
        return {
            id: row.id,
            from: handles.get(row.from_user) ?? '',
            to: handles.get(row.to_user) ?? '',
            at: row.created_at.toISOString(),
            person: other === undefined
                ? { id: handle, handle, displayName: handle, bio: '', hue: 0, isMinor: false }
                : seenBy(viewer, other, direction)
        };
    };

    /** A line reported in a group: whoever reads the copy is told, with nobody named (MS-D44), and rung for its count. */
    const toldOfReport = (groupId: string, againstId: string, reporter: string) => courtesy('group report notices', async () =>
    {
        const [readers, slug] = await Promise.all([group.reportReaders(groupId, againstId, reporter), group.slugOf(groupId)]);

        if (slug === null)
        {
            return;
        }

        for (const reader of readers)
        {
            await tell({ userId: reader, kind: 'group-report', actorId: null, ref: { groupId: slug }, dedupeKey: `group-report:${ groupId }` });
        }
        live?.socialChanged(...readers);
    });

    const ringShared = async (me: string, other: string) =>
    {
        if (live === undefined)
        {
            return;
        }

        const theirs = new Set(await chat.seatedIn(other));

        for (const conversationId of await chat.seatedIn(me))
        {
            if (theirs.has(conversationId))
            {
                live.chatChanged(conversationId, me, other);
            }
        }
    };

    return {
        async graph(me)
        {
            const viewer = await social.person(me);
            if (viewer === null)
            {
                return { friends: [], incoming: [], outgoing: [], blocked: [], mutes: [] };
            }

            const [friends, requests, blocked, mutes] = await Promise.all([
                social.friends(me),
                social.requests(me),
                social.blocked(me),
                social.mutes(me)
            ]);

            // A request names two people, and the wire names people by handle - so the two
            // uuids on the row have to be resolved before it leaves.
            const parties = [
                ...requests.incoming.flatMap((row) => [row.from_user, row.to_user]),
                ...requests.outgoing.flatMap((row) => [row.from_user, row.to_user])
            ];
            const handles = await social.handlesOf([...parties, ...mutes.filter((one) => one.kind === 'person').map((one) => one.id)]);

            // And the PERSON travels too, because the browser renders the row out of a cache of
            // what this server has sent it. Sending only handles made a request from somebody
            // it had never seen render as nothing at all.
            const others = new Map((await social.peopleOf(parties)).map((row) => [row.id, row]));

            return {
                // A friend's presence is always visible to them, which is why the relation is
                // passed as 'friend' rather than looked up again per row.
                friends: friends.map((row) => seenBy(viewer, row, 'friend')),
                incoming: requests.incoming.map((row) => asRequest(row, handles, viewer, others, 'incoming')),
                outgoing: requests.outgoing.map((row) => asRequest(row, handles, viewer, others, 'outgoing')),
                blocked: blocked.map((row) => seenBy(viewer, row, 'blocked')),
                mutes: mutes.flatMap((one) =>
                {
                    if (one.kind !== 'person')
                    {
                        return [one];
                    }

                    const handle = handles.get(one.id);

                    return handle === undefined ? [] : [{ kind: one.kind, id: handle }];
                })
            };
        },

        async directory(me, limit)
        {
            const viewer = await social.person(me);
            if (viewer === null)
            {
                return [];
            }
            const people = await social.directory(me, limit);
            const friends = new Set((await social.friends(me)).map((row) => row.id));
            return people.map((row) => seenBy(viewer, row, friends.has(row.id) ? 'friend' : 'none'));
        },

        async search(me, asked, limit)
        {
            const viewer = await social.person(me);
            if (viewer === null)
            {
                return [];
            }
            const people = await social.search(me, asked, limit);
            const friends = new Set((await social.friends(me)).map((row) => row.id));
            return people.map((row) => seenBy(viewer, row, friends.has(row.id) ? 'friend' : 'none'));
        },

        async suggestions(me, limit)
        {
            const viewer = await social.person(me);
            if (viewer === null)
            {
                return [];
            }
            const ranked = await social.suggestions(me, limit);
            return ranked.map((entry) => ({ person: seenBy(viewer, entry.person, 'none'), mutual: entry.mutual }));
        },

        async names(handles)
        {
            return (await social.namesOf(handles)).map((row) => ({
                ...(row.ai ? { ai: true as const } : {}),
                id: row.handle,
                handle: row.handle,
                displayName: row.display_name,
                bio: row.bio,
                ...(row.avatar === null ? {} : { avatar: row.avatar }),
                hue: row.hue,
                isMinor: row.is_minor,
                ...worn('deco', row.deco),
                ...worn('nameplate', row.nameplate)
            }));
        },

        async shown(handle)
        {
            const subject = await social.personByHandle(handle);

            if (subject === null || subject.is_minor)
            {
                return null;
            }

            return {
                person: {
                    ...(subject.ai ? { ai: true as const } : {}),
                    handle: subject.handle,
                    displayName: subject.display_name,
                    bio: subject.bio,
                    ...(subject.avatar === null ? {} : { avatar: subject.avatar }),
                    hue: subject.hue,
                    ...worn('deco', subject.deco),
                    ...worn('nameplate', subject.nameplate)
                },
                joinedAt: subject.created_at.toISOString(),
                ...worn('theme', subject.theme),
                ...worn('effect', subject.effect)
            };
        },

        async view(me, handle)
        {
            const [viewer, subject] = await Promise.all([social.person(me), social.personByHandle(handle)]);
            if (viewer === null || subject === null)
            {
                return null;
            }

            const { relation } = await social.relationOf(me, subject.id);
            const mutual = (await social.mutualWith(me, [subject.id])).get(subject.id) ?? 0;
            const refusal = await social.mayMessage(me, subject.id);

            return {
                person: seenBy(viewer, subject, relation),
                relation,
                mutual,
                joinedAt: subject.created_at.toISOString(),
                ...(refusal === null ? {} : { refusal }),
                ...worn('theme', subject.theme),
                ...worn('effect', subject.effect)
            };
        },

        // Every one of these moves who may see or reach whom, so every one of them tells the
        // hub - including `setPrivacy` below, which writes the very column `maySeeOnline`
        // reads. A write that forgets leaves a cached edge standing until its ceiling.
        async sendRequest(me, handle)
        {
            const other = await mustResolve(handle);
            const outcome = await social.sendRequest(me, other);

            // Deduped on the SENDER, so asking twice is one notification. A request that was
            // answered by the asking - both sides wanted it - tells the other person they
            // were accepted rather than that they were asked.
            await tell({
                userId: other,
                kind: outcome.outcome === 'accepted' ? 'friend-accepted' : 'friend-request',
                actorId: me,
                ref: {},
                dedupeKey: `friend:${ me }`
            });

            if (outcome.outcome === 'accepted')
            {
                await retract(me, 'friend-request', `friend:${ other }`);
                live?.edgesChanged(me, other);
            }
            else
            {
                live?.socialChanged(me, other);
            }
            return outcome;
        },

        async answerRequest(me, requestId, outcome)
        {
            const asker = await social.requesterOf(me, requestId);
            await social.answerRequest(me, requestId, outcome);
            await courtesy('party revalidate', () => party.revalidate(me));

            // Only an acceptance is worth telling somebody about. A decline that announced
            // itself would be a product that makes saying no cost something.
            if (asker === null)
            {
                live?.socialChanged(me);
                return;
            }

            if (outcome === 'accepted')
            {
                await tell({
                    userId: asker,
                    kind: 'friend-accepted',
                    actorId: me,
                    ref: {},
                    dedupeKey: `friend:${ me }`
                });
            }

            await retract(me, 'friend-request', `friend:${ asker }`);

            if (outcome === 'accepted')
            {
                live?.edgesChanged(me, asker);
            }
            else
            {
                live?.socialChanged(me, asker);
            }
        },

        async withdrawRequest(me, handle)
        {
            const other = await mustResolve(handle);
            await social.withdrawRequest(me, other);
            await retract(other, 'friend-request', `friend:${ me }`);
            live?.socialChanged(me, other);
        },

        async removeFriend(me, handle)
        {
            const other = await mustResolve(handle);
            await social.removeFriend(me, other);
            await courtesy('party revalidate', () => party.revalidate(me));
            await recall(me);
            live?.edgesChanged(me, other);
        },

        async block(me, handle)
        {
            const other = await mustResolve(handle);
            await social.block(me, other);
            await courtesy('party revalidate', () => party.revalidate(me));
            await recall(me);
            await retract(other, 'friend-request', `friend:${ me }`);
            await retract(me, 'friend-request', `friend:${ other }`);
            live?.edgesChanged(me, other);
            await ringShared(me, other);
        },

        async unblock(me, handle)
        {
            const other = await mustResolve(handle);
            await social.unblock(me, other);
            await courtesy('party revalidate', () => party.revalidate(me));
            live?.edgesChanged(me, other);
            await ringShared(me, other);
        },
        async setMute(me, kind, subjectId, muted)
        {
            if (kind !== 'person')
            {
                await social.setMute(me, kind, subjectId, muted);
                return;
            }

            const person = await social.personByHandle(subjectId);

            if (person === null)
            {
                throw new NotFoundError('That account does not exist.');
            }

            await social.setMute(me, kind, person.id, muted);
        },

        /**
         * Files a report, and CHECKS the disclosure before writing it.
         *
         * Two things have to hold, and they answer different questions. The commitment proves
         * the words are the words - recomputed from the key the reporter disclosed, so a single
         * character changed produces a different value. The frank proves the message passed
         * through this server at all, from that sender in that conversation, because recomputing
         * it needs a key only this server has.
         *
         * A disclosure that fails either is refused rather than stored without its proof: a
         * report moderation cannot check is worse than no report, because somebody will read it
         * anyway and act on it.
         *
         * Membership is checked too. A conversation the reporter is not in answers exactly as
         * one that does not exist, here as everywhere else.
         */
        report: async (me, handle, category, disclosure) =>
        {
            const againstId = await mustResolve(handle);
            const kind = category as Parameters<typeof social.report>[2];
            const details = disclosure?.details?.trim() ?? '';
            const said = details === '' ? null : details;

            if (disclosure?.conversationId === undefined || disclosure.messageId === undefined
                || disclosure.text === undefined || disclosure.frankingKey === undefined)
            {
                return social.report(me, againstId, kind, null, null, said);
            }

            await chat.mustBeMember(me, disclosure.conversationId);

            const row = await chat.frankedMessage(disclosure.conversationId, disclosure.messageId);

            if (row === null || row.commitment === null || row.frank === null
                || row.client_at === null || row.sender_device_id === null
                || row.sender_account_id === null)
            {
                throw new NotFoundError('No message with that id in this conversation.');
            }

            // The message has to be the reported person's. Franking proves what was said and
            // that it passed through here; it says nothing about WHO is being accused, and
            // without this a report against anybody could carry anybody else's words - a
            // moderator would read a real, verified, correctly-attributed message and act on it
            // against the wrong person. The one thing the whole mechanism exists to prevent.
            if (row.sender_account_id !== againstId)
            {
                throw new ForbiddenError('That message was not sent by the person being reported.');
            }

            if (!discloses(disclosure.frankingKey, disclosure.text, row.commitment))
            {
                throw new ForbiddenError('That is not what the message says.');
            }

            const seen = franking.holds({
                conversationId: disclosure.conversationId,
                messageId: row.id,
                senderAccountId: row.sender_account_id,
                senderDeviceId: row.sender_device_id,
                clientAt: row.client_at.getTime(),
                commitment: row.commitment
            }, row.frank);

            if (!seen)
            {
                throw new ForbiddenError('That message cannot be verified, so it cannot be reported.');
            }

            const groupId = disclosure.group === true ? await chat.groupOf(disclosure.conversationId) : null;
            const id = await social.report(me, againstId, kind, {
                messageId: row.id,
                text: disclosure.text,
                frankingKey: disclosure.frankingKey,
                ...(row.kind === 'voice' && row.voice_id !== null ? { voiceId: row.voice_id } : {}),
                ...(row.kind === 'file' && row.file_id !== null ? { fileId: row.file_id } : {})
            }, groupId, said);

            if (groupId !== null)
            {
                await toldOfReport(groupId, againstId, me);
            }
            return id;
        },

        async reports(me)
        {
            const rows = await social.reportsBy(me);
            const handles = await social.handlesOf(rows.map((row) => row.against));
            return rows.map((row) => ({
                id: row.id,
                against: handles.get(row.against) ?? '',
                category: row.category,
                status: row.status,
                at: row.created_at.toISOString()
            }));
        },

        async privacy(me)
        {
            const row = await social.person(me);
            if (row === null)
            {
                return { allowStrangerMessages: false, showOnline: false, isMinor: false };
            }
            return {
                allowStrangerMessages: row.allow_stranger_messages,
                showOnline: row.show_online,
                isMinor: row.is_minor
            };
        },

        async setPrivacy(me, wanted)
        {
            const row = await social.setPrivacy(me, wanted);
            await courtesy('party revalidate', () => party.revalidate(me));
            live?.edgesChanged(me);
            return {
                allowStrangerMessages: row.allow_stranger_messages,
                showOnline: row.show_online,
                isMinor: row.is_minor
            };
        }
    };
}
