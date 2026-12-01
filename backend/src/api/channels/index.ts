/** Channels: one-to-many posts, polls and their members. The module's public surface. */
import { ChannelMember } from './entities/channel-member.entity.ts';
import { ChannelPost } from './entities/channel-post.entity.ts';
import { ChannelVote } from './entities/channel-vote.entity.ts';
import { Channel } from './entities/channel.entity.ts';

export * from './channels.contract.ts';
export { type ChannelPortDeps, createChannelPort } from './channels.port.ts';
export { channelsRoutes } from './channels.routes.ts';
export {
    type ChannelService,
    type ChannelView,
    createChannelService,
    type PollView,
    type PostView
} from './channels.service.ts';
export { ChannelMember, ChannelPost, ChannelVote, Channel };

/** The module's entities, for the data source. */
export const CHANNELS_ENTITIES = [ChannelMember, ChannelPost, ChannelVote, Channel];
