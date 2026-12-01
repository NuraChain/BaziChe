/** Friends: friendships, friend requests, blocks, mutes and reports of people. The module's public surface. */
import { Block } from './entities/block.entity.ts';
import { FriendRequest } from './entities/friend-request.entity.ts';
import { Friendship } from './entities/friendship.entity.ts';
import { Mute } from './entities/mute.entity.ts';
import { Report } from './entities/report.entity.ts';

export * from './friends.contract.ts';
export {
    folded,
    LETTERS_READ,
    LETTERS_TYPED,
    likeLiteral,
    NAMES_MAX,
    PEOPLE_FOUND_MAX,
    SEARCH_FROM,
    searchNeedle
} from './friends.names.ts';
export { createSocialPort, type SocialPortDeps } from './friends.port.ts';
export { friendsRoutes } from './friends.routes.ts';
export { createSocialService, type PersonRow, type RequestRow, type SocialService } from './friends.service.ts';
export { Block, FriendRequest, Friendship, Mute, Report };

/** The module's entities, for the data source. */
export const FRIENDS_ENTITIES = [Block, FriendRequest, Friendship, Mute, Report];
