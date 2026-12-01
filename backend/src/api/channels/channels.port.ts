import { NotFoundError } from '@azerothjs/http';
import type { DataSource } from 'typeorm';
import type { ServerConfig } from '../../core/env.ts';
import type { WriteListener } from '../../core/realtime/live.ts';
import type { createSocialService } from '../friends/friends.service.ts';
import type { Notification } from '../notifications/notifications.types.ts';
import { createChannelService } from './channels.service.ts';
import type { ChannelPort } from './channels.types.ts';

/** What createChannelPort is given by the composition root. */
export interface ChannelPortDeps
{
    live?: WriteListener;
    courtesy: (what: string, run: () => Promise<void>) => Promise<void>;
    tell: (input: { userId: string; kind: Notification['kind']; actorId: string | null; ref: Record<string, string>; dedupeKey: string; }) => Promise<void>;
    retract: (userId: string, kind: Notification['kind'], dedupeKey: string) => Promise<void>;
    social: ReturnType<typeof createSocialService>;
    db: DataSource;
    config: ServerConfig;
}

/** Channels: one-to-many posts, polls and their members: the port the routes call. */
export function createChannelPort({ live, courtesy, tell, retract, social, db, config }: ChannelPortDeps): ChannelPort
{
    const channels = createChannelService(db, social, config.origin);

    /**
     * Tells everybody in a channel, and anybody else named, that it changed: each reads it again, as
     * a room's change is said and never carried.
     */
    const ringChannel = async (channelId: string, ...also: string[]) =>
    {
        for (const userId of new Set([...await channels.membersOf(channelId), ...also]))
        {
            live?.selfChanged(userId, 'channels');
        }
    };

    /** A person named by handle, or the answer a missing one gets. */
    const personNamed = async (handle: string) =>
    {
        const other = await social.personByHandle(handle);

        if (other === null)
        {
            throw new NotFoundError('No account with that name.');
        }
        return other;
    };

    return {
        mine: (me) => channels.mine(me),

        discover: (me, limit) => channels.discover(me, limit),

        view: (me, slug) => channels.view(me, slug),

        async create(me, input)
        {
            const made = await channels.create(me, input);

            live?.selfChanged(me, 'channels');
            return made;
        },

        async edit(me, slug, input)
        {
            const after = await channels.edit(me, slug, input);

            await ringChannel(after.id);
            return after;
        },

        async join(me, slug)
        {
            const joined = await channels.join(me, slug);

            await ringChannel(joined.id);
            return joined.channel;
        },

        async leave(me, slug)
        {
            const id = await channels.leave(me, slug);

            await ringChannel(id, me);
        },

        async invite(me, slug, handle)
        {
            const other = await personNamed(handle);
            const invited = await channels.invite(me, slug, other.id);

            if (invited.arrived)
            {
                await courtesy('channel invite notice', () => tell({
                    userId: other.id,
                    kind: 'channel-invite',
                    actorId: me,
                    ref: { channelId: invited.channel.slug },
                    dedupeKey: `channel:${ invited.id }`
                }));
            }
            await ringChannel(invited.id);
            return invited.channel;
        },

        async remove(me, slug, handle)
        {
            const other = await personNamed(handle);
            const after = await channels.remove(me, slug, other.id);

            await courtesy('channel invite retraction', () => retract(other.id, 'channel-invite', `channel:${ after.id }`));
            await ringChannel(after.id, other.id);
            return after.channel;
        },

        async setRole(me, slug, handle, role)
        {
            const other = await personNamed(handle);
            const after = await channels.setRole(me, slug, other.id, role);

            await ringChannel(after.id);
            return after.channel;
        },

        async transfer(me, slug, handle)
        {
            const other = await personNamed(handle);
            const after = await channels.transfer(me, slug, other.id);

            await ringChannel(after.id);
            return after.channel;
        },

        async destroy(me, slug)
        {
            for (const userId of await channels.destroy(me, slug))
            {
                live?.selfChanged(userId, 'channels');
            }
        },

        members: (me, slug) => channels.members(me, slug),

        posts: (me, slug, cursor) => channels.posts(me, slug, cursor),

        markRead: (me, slug) => channels.markRead(me, slug),

        async post(me, slug, input)
        {
            const made = await channels.post(me, slug, input);

            await ringChannel(made.id);
            return made.post;
        },

        async removePost(me, slug, postId)
        {
            await ringChannel(await channels.removePost(me, slug, postId));
        },

        async vote(me, slug, postId, choices)
        {
            const after = await channels.vote(me, slug, postId, choices);

            await ringChannel(after.id);
            return after.post;
        },

        async closePoll(me, slug, postId)
        {
            const after = await channels.closePoll(me, slug, postId);

            await ringChannel(after.id);
            return after.post;
        }
    };
}
