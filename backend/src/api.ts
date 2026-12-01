
import { requireSession } from './core/http/auth.ts';
import type { Ports } from './ports.ts';
import { supportRoutes } from './api/support/support.routes.ts';
import { metaRoutes } from './api/meta/meta.routes.ts';
import { authRoutes } from './api/auth/auth.routes.ts';
import { devicesRoutes } from './api/devices/devices.routes.ts';
import { notificationsRoutes } from './api/notifications/notifications.routes.ts';
import { friendsRoutes } from './api/friends/friends.routes.ts';
import { profileRoutes } from './api/profile/profile.routes.ts';
import { groupsRoutes } from './api/groups/groups.routes.ts';
import { channelsRoutes } from './api/channels/channels.routes.ts';
import { chatRoutes } from './api/chat/chat.routes.ts';
import { callsRoutes } from './api/calls/calls.routes.ts';
import { shopRoutes } from './api/shop/shop.routes.ts';
import { vaultRoutes } from './api/vault/vault.routes.ts';
import { donationsRoutes } from './api/donations/donations.routes.ts';
import { marketsRoutes } from './api/markets/markets.routes.ts';
import { invitesRoutes } from './api/invites/invites.routes.ts';
import { gamesRoutes } from './api/games/games.routes.ts';
import { tablesRoutes } from './api/tables/tables.routes.ts';
import { matchesRoutes } from './api/matches/matches.routes.ts';
import { adminRoutes } from './api/admin/admin.routes.ts';

export function buildApi(ports: Ports)
{
    const session = requireSession((request) => ports.identity.principal(request));

    return {
        ...metaRoutes(ports),
        ...gamesRoutes(ports),
        ...authRoutes(ports, session),
        ...profileRoutes(ports, session),
        ...adminRoutes(ports, session),
        ...vaultRoutes(ports, session),
        ...invitesRoutes(ports, session),
        ...shopRoutes(ports, session),
        ...donationsRoutes(ports, session),
        ...marketsRoutes(ports, session),
        ...supportRoutes(ports, session),
        ...friendsRoutes(ports, session),
        ...groupsRoutes(ports, session),
        ...channelsRoutes(ports, session),
        ...tablesRoutes(ports, session),
        ...callsRoutes(ports, session),
        ...matchesRoutes(ports, session),
        ...notificationsRoutes(ports, session),
        ...devicesRoutes(ports, session),
        ...chatRoutes(ports, session)
    };
}

/** The shape the browser builds its client from. Types only - erased at build. */
export type Api = ReturnType<typeof buildApi>;
