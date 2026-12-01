import type { SupportPort } from './api/support/support.types.ts';
import type { AdminPort } from './api/admin/admin.types.ts';
import type { MatchPort } from './api/matches/matches.types.ts';
import type { PartyPort, TablePort } from './api/tables/tables.types.ts';
import type { CataloguePort } from './api/games/games.types.ts';
import type { InvitePort } from './api/invites/invites.types.ts';
import type { MarketPort } from './api/markets/markets.types.ts';
import type { DonatePort } from './api/donations/donations.types.ts';
import type { VaultPort } from './api/vault/vault.types.ts';
import type { ShopPort } from './api/shop/shop.types.ts';
import type { CallPort } from './api/calls/calls.types.ts';
import type { ChatPort } from './api/chat/chat.types.ts';
import type { ChannelPort } from './api/channels/channels.types.ts';
import type { GroupPort } from './api/groups/groups.types.ts';
import type { ChainPort } from './api/profile/profile.types.ts';
import type { SocialPort } from './api/friends/friends.types.ts';
import type { NotifyPort } from './api/notifications/notifications.types.ts';
import type {
    DevicePort
} from './api/devices/devices.types.ts';
import type { IdentityPort } from './api/auth/auth.types.ts';
import type { MetaPort } from './api/meta/meta.types.ts';

/** Every port the API declaration may reach. One member per domain. */
export interface Ports
{
    support: SupportPort;
    meta: MetaPort;
    catalogue: CataloguePort;
    identity: IdentityPort;
    social: SocialPort;
    group: GroupPort;
    channels: ChannelPort;
    table: TablePort;
    party: PartyPort;
    calls: CallPort;
    match: MatchPort;
    notify: NotifyPort;
    device: DevicePort;
    chat: ChatPort;
    chain: ChainPort;
    vault: VaultPort;
    invites: InvitePort;
    shop: ShopPort;
    donate: DonatePort;
    markets: MarketPort;
    admin: AdminPort;
}
