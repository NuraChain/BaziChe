import { NotFoundError } from '@azerothjs/http';
import type { DataSource } from 'typeorm';
import { getAddress } from 'viem';

import { may, ownersOf, shownOwnersOf, type Ability, type AbleTo, type GrantedRole } from '../../api/admin/admin.contract.ts';
import { createNoticeService, createPeopleService } from '../../api/admin/index.ts';
import { isAdminAddress } from '../../api/auth/auth.contract.ts';
import { createIdentityService } from '../../api/auth/index.ts';
import { createCallService } from '../../api/calls/index.ts';
import { createChatService, createFranking } from '../../api/chat/index.ts';
import { createDeviceService } from '../../api/devices/index.ts';
import { maySeeOnline, type PersonSummary } from '../../api/friends/friends.contract.ts';
import { createSocialService, type PersonRow } from '../../api/friends/index.ts';
import { createCatalogueService } from '../../api/games/index.ts';
import { createGroupService } from '../../api/groups/index.ts';
import { ENGINES, createMatchService } from '../../api/matches/index.ts';
import { createNotifyService } from '../../api/notifications/index.ts';
import { createAchieveService } from '../../api/profile/index.ts';
import { worn } from '../../api/shop/shop.contract.ts';
import { createShopService } from '../../api/shop/index.ts';
import { createTableService } from '../../api/tables/index.ts';
import type { ServerConfig } from '../env.ts';
import { SESSION_TTL_SECONDS } from '../http/auth.ts';

/**
 * Every module's domain service, each built once over the one DataSource, and what is read straight
 * off them: who is staff and what they may do, what is live now, and a person as a viewer sees them.
 */
export function createServices(db: DataSource, config: ServerConfig)
{
    const social = createSocialService(db);
    const franking = createFranking(config.secret);
    const chat = createChatService(db, social, franking);
    const group = createGroupService(db, social);
    const achieve = createAchieveService(db);

    const owners = () => ownersOf(config.adminWallet);

    const table = createTableService(db, social);
    const catalogue = createCatalogueService(db);
    const notify = createNotifyService(db, social);
    const shop = createShopService(db);
    const match = createMatchService(db, achieve, ENGINES, shop.looksAt);
    const calls = createCallService(db, social, group);

    const mustTable = async (me: string, tableId: string, token?: string) =>
    {
        const found = await table.byId(me, tableId, token);
        if (found === null)
        {
            throw new NotFoundError('No table there.');
        }
        return found;
    };

    const shownOwners = () => shownOwnersOf(config.adminWallet);

    const accounts = createPeopleService(db, owners, shownOwners, config.origin);

    const notices = createNoticeService(db);

    const liveNow = async () =>
    {
        const [counts, notice] = await Promise.all([catalogue.live(), notices.current()]);

        return { ...counts, ...(notice === null ? {} : { notice }) };
    };

    const device = createDeviceService(db, {
        origin: config.origin,
        chainId: config.chainId,
        rpcUrl: config.rpcUrl
    });

    const identity = createIdentityService(db, {
        origin: config.origin,
        chainId: config.chainId,
        rpcUrl: config.rpcUrl,
        sessionTtlSeconds: SESSION_TTL_SECONDS,
        vault: config.vaultAddress
    });

    const roleOf = (row: { address: string | null; staff_role: GrantedRole | null }) =>
        isAdminAddress(row.address, config.adminWallet) ? 'owner' as const : row.staff_role;

    const staffOf = async (me: string) =>
    {
        const row = await identity.profileFor(me);
        const role = row === null || row.is_suspended ? null : roleOf(row);

        return row === null || role === null
            ? null
            : { id: row.id, handle: row.handle, role, address: row.address === null ? null : getAddress(row.address) };
    };

    const ableTo: AbleTo = async (me: string, ability: Ability) =>
    {
        const actor = await staffOf(me);

        return actor !== null && may(actor.role, ability) ? actor : null;
    };

    const seenBy = (viewer: PersonRow, row: PersonRow, relation: Parameters<typeof maySeeOnline>[2]): PersonSummary =>
    {
        const summary: PersonSummary = {
            ...(row.ai ? { ai: true as const } : {}),
            // The handle, not the uuid. The browser keys people by handle - it is the public
            // identifier, it is what the URL carries, and it is what a message's author is - so
            // the wire says the same thing everywhere rather than two names for one person.
            id: row.handle,
            handle: row.handle,
            displayName: row.display_name,
            bio: row.bio,
            ...(row.avatar === null ? {} : { avatar: row.avatar }),
            hue: row.hue,
            isMinor: row.is_minor,
            ...worn('deco', row.deco),
            ...worn('nameplate', row.nameplate)
        };

        if (row.last_seen_at !== null && maySeeOnline(social.partyOf(viewer), social.partyOf(row), relation))
        {
            summary.lastSeenAt = row.last_seen_at.toISOString();
        }
        return summary;
    };

    return {
        social, franking, chat, group, achieve, owners, table, catalogue, notify, shop, match, calls, mustTable,
        shownOwners, accounts, notices, liveNow, device, identity, roleOf, ableTo, seenBy
    };
}

export type DomainServices = ReturnType<typeof createServices>;
