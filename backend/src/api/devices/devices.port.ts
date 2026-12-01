import type { DataSource } from 'typeorm';
import type { WriteListener } from '../../core/realtime/live.ts';
import { createRecoveryService } from './internal/devices.recovery-service.ts';
import type { DeviceRow, createDeviceService } from './devices.service.ts';
import type { Device, DevicePort } from './devices.types.ts';

/** What createDevicePort is given by the composition root. */
export interface DevicePortDeps
{
    device: ReturnType<typeof createDeviceService>;
    ringRooms: (userId: string) => Promise<void>;
    live?: WriteListener;
    db: DataSource;
}

/** The devices port: a person's devices, enrolling and revoking them, the keys a conversation's devices hold, and recovery. */
export function createDevicePort({ device, ringRooms, live, db }: DevicePortDeps): DevicePort
{
    const recovery = createRecoveryService(db);

    /**
     * A device as the browser reads it.
     *
     * Both public keys go out, because the client re-derives the id from them on every read and a
     * row it cannot check is a row it has to take on trust. `revoked` is a boolean rather than the
     * timestamp behind it: a date on the wire is a date somebody eventually displays in the wrong
     * timezone.
     */
    const asDevice = (row: DeviceRow): Device => ({
        id: row.id,
        label: row.label,
        exchangeKey: row.exchange_key,
        signingKey: row.signing_key,
        attested: row.attested,
        revoked: row.revoked_at !== null,
        createdAt: row.created_at.toISOString(),
        ...(row.last_seen_at === null ? {} : { lastSeenAt: row.last_seen_at.toISOString() })
    });

    return {
        async list(me, sessionId)
        {
            const [devices, current] = await Promise.all([
                device.list(me),
                device.deviceOfSession(sessionId)
            ]);
            return { devices: devices.map(asDevice), ...(current === null ? {} : { current }) };
        },

        challenge: (me, deviceId) => device.challenge(me, deviceId),

        /**
         * Enrolling changes who this account can be sealed to, so it rings every room it is in:
         * a peer with the thread open re-reads the epoch, sees `stale`, and the next thing anybody
         * says is sealed to the new browser too.
         */
        async enrol(me, sessionId, input)
        {
            const row = await device.enrol(me, sessionId, input);

            await ringRooms(me);
            return asDevice(row);
        },

        async rename(me, deviceId, label)
        {
            const row = await device.rename(me, deviceId, label);
            live?.selfChanged(me, 'devices');
            return asDevice(row);
        },

        /**
         * Revoking has to REACH the device, not merely mark it.
         *
         * The sessions bound to it are revoked in the same transaction, and their sockets are
         * closed here - a revoked device holding a live connection is a device that has not
         * been revoked yet.
         */
        async revoke(me, deviceId)
        {
            const { device: row, sessions } = await device.revoke(me, deviceId);
            if (sessions.length > 0)
            {
                live?.sessionsRevoked(sessions);
            }

            // The same doorbell, for the opposite reason: this device must stop being wrapped
            // to, and nobody else learns that until they read the epoch again.
            await ringRooms(me);
            return asDevice(row);
        },

        /* ------------------------------------------------------ recovery */

        async recovery(me)
        {
            const vault = await recovery.vaultOf(me);

            return vault === null
                ? { configured: false }
                : {
                    configured: true,
                    salt: vault.salt,
                    checkValue: vault.check_value,
                    createdAt: vault.created_at.toISOString()
                };
        },

        async setRecovery(me, sessionId, input)
        {
            const vault = await recovery.setVault(me, await device.deviceOfSession(sessionId), input);

            return {
                configured: true,
                salt: vault.salt,
                checkValue: vault.check_value,
                createdAt: vault.created_at.toISOString()
            };
        },

        async clearRecovery(me, sessionId)
        {
            await recovery.clearVault(me, await device.deviceOfSession(sessionId));
        },

        async archive(me, input)
        {
            await recovery.archive(me, input.conversationId, input.epoch, input.wrapped);
        },

        async archived(me)
        {
            return {
                entries: (await recovery.archived(me)).map((row) => ({
                    conversationId: row.conversation_id,
                    epoch: row.epoch,
                    wrapped: row.wrapped
                }))
            };
        },

        async recoveryChallenge(me, deviceId)
        {
            return recovery.challenge(me, deviceId);
        },

        restore: (me, input) => recovery.restore(me, input.deviceId, input.nonce, input.signature)
    };
}
