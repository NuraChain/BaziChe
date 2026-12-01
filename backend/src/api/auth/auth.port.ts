import { BadRequestError, ConflictError } from '@azerothjs/http';
import type { ServerConfig } from '../../core/env.ts';
import { readSessionToken } from '../../core/http/auth.ts';
import type { Notification } from '../notifications/notifications.types.ts';
import type { WriteListener } from '../../core/realtime/live.ts';
import type { GrantedRole, StaffRole } from '../../domains/admin/roles.ts';
import { isDeviceId } from '../devices/devices.id.ts';
import { namesDevice } from '../devices/devices.resource.ts';
import type { createDeviceService } from '../devices/devices.service.ts';
import type { createInviteService } from '../../domains/invite/service.ts';
import type { createNotifyService } from '../notifications/notifications.service.ts';
import { worn, type ProfileLooks } from '../../domains/shop/looks.ts';
import type { createIdentityService } from './auth.service.ts';
import type { Account, IdentityPort } from './auth.types.ts';

/** What createIdentityPort is given by the composition root. */
export interface IdentityPortDeps
{
    identity: ReturnType<typeof createIdentityService>;
    live?: WriteListener;
    device: ReturnType<typeof createDeviceService>;
    courtesy: (what: string, run: () => Promise<void>) => Promise<void>;
    invites: ReturnType<typeof createInviteService>;
    tell: (input: { userId: string; kind: Notification['kind']; actorId: string | null; ref: Record<string, string>; dedupeKey: string }) => Promise<void>;
    ringRooms: (userId: string) => Promise<void>;
    notify: ReturnType<typeof createNotifyService>;
    ringProfile: (userId: string) => Promise<void>;
    config: ServerConfig;
    roleOf: (row: { address: string | null; staff_role: GrantedRole | null }) => StaffRole | null;
}

/** The identity port: signing in and out, the session's account, and changing one's own profile. */
export function createIdentityPort({ identity, live, device, courtesy, invites, tell, ringRooms, notify, ringProfile, config, roleOf }: IdentityPortDeps): IdentityPort
{
    // Secure cookies require TLS, and the browser silently drops a Secure cookie on plain http -
    // which in development is every request. Decided from configuration, never from a header a
    // caller controls.
    const secureCookies = config.origin.startsWith('https://');
    const present = (row: {
        id: string;
        handle: string;
        display_name: string;
        bio: string;
        avatar: string | null;
        hue: number;
        is_minor: boolean;
        address: string | null;
        created_at: Date;
        staff_role: GrantedRole | null;
    } & ProfileLooks): Account =>
    {
        const role = roleOf(row);

        return {
            id: row.id,
            handle: row.handle,
            displayName: row.display_name,
            bio: row.bio,
            ...(row.avatar === null ? {} : { avatar: row.avatar }),
            hue: row.hue,
            isMinor: row.is_minor,
            joinedAt: row.created_at.toISOString(),
            address: row.address ?? undefined,
            ...(role === null ? {} : { staff: role }),
            ...worn('deco', row.deco),
            ...worn('nameplate', row.nameplate),
            ...worn('theme', row.theme),
            ...worn('effect', row.effect)
        };
    };

    return {
        secureCookies,

        async principal(request)
        {
            const token = readSessionToken(request, secureCookies);
            const who = token === null ? null : await identity.principalFor(token);

            if (who !== null)
            {
                live?.seen(who.userId);
            }

            return who;
        },

        async ended(request)
        {
            const token = readSessionToken(request, secureCookies);

            return token === null ? null : await identity.endedFor(token);
        },

        async me(userId)
        {
            const row = await identity.profileFor(userId);
            return row === null ? null : present(row);
        },

        async challenge(address, deviceId)
        {
            if (deviceId !== undefined && !isDeviceId(deviceId))
            {
                throw new BadRequestError('That is not a device id.');
            }
            const named = deviceId !== undefined && !(await device.liveFor(address, deviceId)) ? deviceId : undefined;
            return identity.challenge(address, named);
        },

        async signInWithWallet(input)
        {
            const result = await identity.signInWithWallet(input);
            const { userId, sessionId } = result.principal;

            if (result.created)
            {
                await courtesy('referral', async () =>
                {
                    const inviterId = await invites.refer(userId, input.invite);

                    if (inviterId !== null)
                    {
                        await tell({ userId: inviterId, kind: 'invite-joined', actorId: userId, ref: {}, dedupeKey: `invite-joined:${ userId }` });
                    }
                });
            }

            if (input.device !== undefined && namesDevice(result.proof.message, input.device.id))
            {
                try
                {
                    await device.enrol(userId, sessionId, { ...input.device, userAgent: input.userAgent }, result.proof);
                    await ringRooms(userId);
                }
                catch (error)
                {
                    if (!(error instanceof ConflictError))
                    {
                        throw error;
                    }
                }
            }

            const row = await identity.profileFor(userId);
            return { token: result.token, account: present(row!) };
        },

        async signOut(sessionId)
        {
            await identity.signOut(sessionId);
            live?.sessionsRevoked([sessionId]);
        },

        async signOutEverywhere(userId)
        {
            const ended = await identity.signOutEverywhere(userId);

            await courtesy('letting go of push subscriptions', () => notify.forgetReach(userId));
            live?.sessionsRevoked(ended);
            return ended.length;
        },
        async claimHandle(userId, handle)
        {
            const claimed = await identity.claimHandle(userId, handle);
            live?.edgesChanged(userId);
            await ringProfile(userId);
            return claimed;
        },

        async setProfile(userId, input)
        {
            const row = await identity.setProfile(userId, input);
            await ringProfile(userId);
            return present(row);
        },

        async uploadAvatar(data)
        {
            return { url: await identity.uploadAvatar(data) };
        },

        avatar: (hash) => identity.avatar(hash)
    };
}
