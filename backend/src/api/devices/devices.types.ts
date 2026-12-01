import type { Infer } from '@azerothjs/schema';
import type { attestation, device, deviceList, recoveryState, archiveList, peerDevice, conversationDevices, peerSigner, conversationSigners } from './devices.schema.ts';
import type { Challenge as DeviceChallenge } from '../auth/auth.contract.ts';

export type Attestation = Infer<typeof attestation>;

export type Device = Infer<typeof device>;

export type DeviceList = Infer<typeof deviceList>;

export type RecoveryState = Infer<typeof recoveryState>;

export type ArchiveList = Infer<typeof archiveList>;

export type PeerDevice = Infer<typeof peerDevice>;

export type ConversationDevices = Infer<typeof conversationDevices>;

export type PeerSigner = Infer<typeof peerSigner>;

export type ConversationSigners = Infer<typeof conversationSigners>;

/**
 * Devices, which hold keys.
 *
 * Nothing here reaches a private key, because there is nowhere on this server one could be put.
 * A device publishes two public keys and an id that is their hash; everything else is bookkeeping
 * about who vouched for it and whether it is still allowed to be a device.
 *
 * Every route is mine-only. A device belonging to somebody else is not refused differently from
 * one that does not exist - the WHERE clause is the authorisation, not a check in front of it.
 */
export interface DevicePort
{
    list(me: string, sessionId: string): Promise<DeviceList>;

    /** The bytes a wallet signs to authorise one device. */
    challenge(me: string, deviceId: string): Promise<DeviceChallenge>;

    enrol(me: string, sessionId: string, input: {
        id: string;
        exchangeKey: string;
        signingKey: string;
        label: string;
        nonce?: string | undefined;
        signature?: string | undefined;
        userAgent: string;
    }): Promise<Device>;

    /* ------------------------------------------------------------ recovery */

    /** Whether this account has a phrase, and the public half of what it needs to use one. */
    recovery(me: string): Promise<RecoveryState>;

    /**
     * Writes or replaces the vault.
     *
     * Needs a live device of this account on the session, so a stolen cookie alone cannot write
     * or clear it.
     */
    setRecovery(me: string, sessionId: string, input: {
        salt: string;
        publicKey: string;
        wrapped: string;
        checkValue: string;
    }): Promise<RecoveryState>;

    /** Throws the vault AND the archive away. A phrase that restores nothing is worse than none. */
    clearRecovery(me: string, sessionId: string): Promise<void>;

    /** Adds one epoch key to the archive. */
    archive(me: string, input: { conversationId: string; epoch: number; wrapped: string }): Promise<void>;

    /** Everything archived, for a browser that has just proved the phrase. */
    archived(me: string): Promise<ArchiveList>;

    /** A one-shot challenge for one of this account's live devices. */
    recoveryChallenge(me: string, deviceId: string): Promise<{ nonce: string; salt: string; expiresAt: string }>;

    /** The sealed archive key, for a browser that proves it holds the phrase. */
    restore(me: string, input: { deviceId: string; nonce: string; signature: string }): Promise<{ wrapped: string }>;

    rename(me: string, deviceId: string, label: string): Promise<Device>;

    /** Signs the device out, burns its id for good, and closes whatever it had open. */
    revoke(me: string, deviceId: string): Promise<Device>;
}
