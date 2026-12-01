import { array, boolean, enumOf, number, object } from '@azerothjs/schema';
import { string } from '../../core/lib/wire.ts';

/**
 * Who vouched for a device, as a closed set.
 *
 * It is a required field on the wire and a required prop on the badge: every device carries a
 * wallet proof, and a device that cannot be proven must not be able to render as one by leaving
 * the question out.
 */
export const attestation = enumOf(['wallet', 'contract']);

/**
 * One device.
 *
 * The public keys are published on purpose. The browser re-derives `id` from them on every read -
 * `id === base64url(SHA-256(exchangeKey || signingKey)).slice(0, 22)` - so a server that swapped a
 * device's keys for its own produces a row that no longer adds up, and the client can see that
 * without asking anyone. PR 12 wraps epoch keys to `exchangeKey` and checks signatures against
 * `signingKey`; there is no private half of either anywhere on this server.
 */
export const device = object({
    id: string(),
    label: string(),
    exchangeKey: string(),
    signingKey: string(),
    attested: attestation,

    /** Revoked devices stay in the list. A signed-out device that vanished would look like a bug. */
    revoked: boolean(),

    createdAt: string(),
    lastSeenAt: string().optional()
});

export const deviceList = object({
    devices: array(device),

    /** The device the session making this request is signed in on, if it has enrolled one. */
    current: string().optional()
});

export const deviceRef = object({ id: string() });

/**
 * What enrolment sends.
 *
 * `nonce` and `signature` are required: every account proves a device with the wallet on it, and
 * the server refuses an enrolment that arrives without one rather than attesting it itself.
 */
export const enrolInput = object({
    id: string({ max: 22 }),
    exchangeKey: string({ max: 512 }),
    signingKey: string({ max: 512 }),
    label: string({ trim: true, max: 64 }),
    nonce: string(),
    signature: string()
});

export const deviceLabelInput = object({ label: string({ trim: true, max: 64 }) });

/**
 * What this account's recovery vault looks like from outside it.
 *
 * `salt` is here because deriving the key needs it and it is public by construction - a salt is
 * part of a key, never part of a secret. `checkValue` is here so a browser can tell somebody their
 * phrase is wrong without first failing to open an archive. Nothing else about the vault travels,
 * and nothing that does would help anybody read a message.
 */
export const recoveryState = object({
    configured: boolean(),
    salt: string().optional(),
    checkValue: string().optional(),
    createdAt: string().optional()
});

/**
 * Writing or replacing the vault.
 *
 * Replacing is how a phrase is rolled: the client re-seals the SAME archive key under a new phrase,
 * so everything already archived stays readable and only the outer wrapping changes. This server
 * cannot tell the two cases apart, which is correct - it can read neither.
 */
export const recoveryVaultInput = object({
    salt: string(),

    /** The uncompressed P-256 point, which verifies a signature and decrypts nothing. */
    publicKey: string(),

    wrapped: string(),
    checkValue: string()
});

/** One epoch key, sealed to the archive key rather than to a device. */
export const archiveInput = object({
    conversationId: string({ max: 36 }),
    epoch: number({ int: true, min: 0, max: 2147483647 }),
    wrapped: string()
});

export const archiveEntry = object({
    conversationId: string(),
    epoch: number(),
    wrapped: string()
});

export const archiveList = object({ entries: array(archiveEntry) });

/** A one-shot challenge for one device, plus the salt needed to derive the key that signs it. */
export const recoveryChallengeInput = object({ deviceId: string() });

export const recoveryChallengeOut = object({
    nonce: string(),
    salt: string(),
    expiresAt: string()
});

export const recoveryRestoreInput = object({
    deviceId: string(),
    nonce: string(),
    signature: string()
});

/** What a browser gets for proving the phrase: the sealed archive key, and nothing else. */
export const recoveryRestoreOut = object({ wrapped: string() });

/**
 * A device of somebody ELSE, as a peer may see it.
 *
 * A separate shape from `device` on purpose, and the difference is what is missing: no label, no
 * last-seen, no confirmation state, no revoked flag. Those answer "what are my devices" for an
 * owner; handing them to anyone who can open a conversation would publish a device count, a
 * last-seen timestamp and a name somebody typed - a description of their life, for a feature that
 * needs two public keys.
 *
 * What IS here is the proof. `attested` is narrowed to the two kinds that can be checked, and the
 * address, message and signature travel with the device so the recipient recovers the signer
 * ITSELF rather than believing this server about it. Without that, "wrap the epoch key to every
 * member device" means wrapping it to whatever list this server hands over.
 */
export const peerDevice = object({
    id: string(),
    exchangeKey: string(),
    signingKey: string(),

    /** Only the provable kinds. A server-attested device is not listed to a peer at all. */
    attested: enumOf(['wallet', 'contract']),

    /** The address that signed the enrolment, the exact bytes, and the signature over them. */
    address: string(),
    message: string(),
    signature: string()
});

/**
 * One member of a conversation and the devices a key may be wrapped to.
 *
 * `devices` is empty rather than absent when somebody has none, because the client has to tell
 * "nobody on the other side can read this" from "I have not loaded the other side yet", and a
 * missing key cannot say that.
 */
export const conversationMember = object({
    /**
     * The account uuid, and the only uuid this product puts on the wire.
     *
     * Everywhere else a person is a handle - the public identifier, the url key, the thing a
     * rename is supposed to change. `nura-e2ee/v1` binds the sender's account into the AAD, and an
     * identifier somebody can rename is one that stops matching a signature made last week. So the
     * crypto gets the immutable id and nothing else does.
     */
    accountId: string(),

    handle: string(),

    /**
     * The wallet this account signs in with.
     *
     * It is what anchors a device attestation to a PERSON, and it is shown so it can be compared out
     * of band the way a safety number is. Without it the attestation chain terminates in an address
     * the server chose, agreeing only with itself. Absent for a member with no device: there is no
     * attestation for it to anchor.
     */
    address: string().optional(),

    devices: array(peerDevice)
});

export const conversationDevices = object({ members: array(conversationMember) });

/**
 * A device that may have signed something in this conversation's past, revoked ones included.
 *
 * The recipient list and the signer list are different questions and this is the second one. A
 * device revoked last month still signed what it signed; hiding it would make every message of
 * every epoch it touched permanently unverifiable, which turns replacing a laptop into losing a
 * conversation's provenance. `revoked` travels so the reader can say which it is looking at, and
 * nothing here is ever a recipient - that list comes from `conversationDevices`, and the server
 * refuses a revoked device as a recipient anyway.
 */
export const peerSigner = object({
    accountId: string(),
    handle: string(),
    id: string(),
    exchangeKey: string(),
    signingKey: string(),
    revoked: boolean(),
    attested: enumOf(['wallet', 'contract']),
    address: string(),
    message: string(),
    signature: string()
});

export const conversationSigners = object({ signers: array(peerSigner) });
