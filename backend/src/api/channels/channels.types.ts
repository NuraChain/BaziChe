import type { Infer } from '@azerothjs/schema';
import type { channelPost, channelSummary } from './channels.schema.ts';

export type ChannelPost = Infer<typeof channelPost>;

export type ChannelSummary = Infer<typeof channelSummary>;

/**
 * Channels: broadcasts beside the sealed chats, readable by this server. People are named by handle
 * and a channel by its slug; a private channel a reader is not in answers as one that is not there.
 */
export interface ChannelPort
{
    mine(me: string): Promise<ChannelSummary[]>;
    discover(me: string, limit: number): Promise<ChannelSummary[]>;
    view(me: string, slug: string): Promise<ChannelSummary>;
    create(me: string, input: { name: string; bio: string; photo: string; privacy: 'public' | 'private' }): Promise<ChannelSummary>;
    edit(me: string, slug: string, input: { name: string; bio: string; photo: string; privacy: 'public' | 'private' }): Promise<ChannelSummary>;
    join(me: string, slug: string): Promise<ChannelSummary>;
    leave(me: string, slug: string): Promise<void>;
    invite(me: string, slug: string, handle: string): Promise<ChannelSummary>;
    remove(me: string, slug: string, handle: string): Promise<ChannelSummary>;
    setRole(me: string, slug: string, handle: string, role: 'admin' | 'member'): Promise<ChannelSummary>;
    transfer(me: string, slug: string, handle: string): Promise<ChannelSummary>;
    destroy(me: string, slug: string): Promise<void>;
    members(me: string, slug: string): Promise<{ handle: string; role: 'owner' | 'admin' | 'member' }[]>;
    posts(me: string, slug: string, cursor: string | undefined): Promise<{ posts: ChannelPost[]; hasMore: boolean; cursor?: string }>;
    markRead(me: string, slug: string): Promise<void>;
    post(me: string, slug: string, input: { kind: 'text' | 'file' | 'poll'; text: string; file?: unknown; poll?: unknown }): Promise<ChannelPost>;
    removePost(me: string, slug: string, postId: string): Promise<void>;
    vote(me: string, slug: string, postId: string, choices: number[]): Promise<ChannelPost>;
    closePoll(me: string, slug: string, postId: string): Promise<ChannelPost>;
}
