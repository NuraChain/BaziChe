import { feature } from '@azerothjs/http/api';
import type { SessionGuard } from '../../core/http/auth.ts';
import { ack } from '../../core/lib/wire.ts';
import { challenge } from '../auth/auth.contract.ts';
import {
    archiveInput,
    archiveList,
    device,
    deviceLabelInput,
    deviceList,
    deviceRef,
    enrolInput,
    recoveryChallengeInput,
    recoveryChallengeOut,
    recoveryRestoreInput,
    recoveryRestoreOut,
    recoveryState,
    recoveryVaultInput
} from './devices.schema.ts';
import type { DevicePort } from './devices.types.ts';

export function devicesRoutes(ports: { device: DevicePort }, session: SessionGuard)
{
    return {
        /**
         * Devices, which will hold keys.
         *
         * Mine-only at the feature, like the notification routes and for the same reason: there is
         * no signed-out view of a device list, and a route added here later should be protected by
         * default rather than by somebody remembering.
         *
         * The id in every path is the one the CLIENT derived from its own keys. The server
         * recomputes it at enrolment and refuses a mismatch, so a path parameter here names keys
         * the caller demonstrably published rather than a number this server handed out.
         */
        devices: feature('/devices', [session], (routes) => ({
            list: routes.get('/', { output: deviceList },
                (context) => ports.device.list(context.principal.userId, context.principal.sessionId)),

            /** The bytes a wallet signs to authorise a device. */
            challenge: routes.post('/challenge', { input: deviceRef, output: challenge },
                (context) => ports.device.challenge(context.principal.userId, context.input.id)),

            enrol: routes.post('/', { input: enrolInput, output: device }, (context) =>
                ports.device.enrol(context.principal.userId, context.principal.sessionId, {
                    ...context.input,
                    userAgent: context.request.headers.get('user-agent') ?? ''
                })),

            rename: routes.post('/:id/label', { input: deviceLabelInput, output: device },
                (context) => ports.device.rename(context.principal.userId, context.params.id, context.input.label)),

            revoke: routes.post('/:id/revoke', { output: device },
                (context) => ports.device.revoke(context.principal.userId, context.params.id)),

            /* ---------------------------------------------------------- recovery */

            /** Whether this account has a phrase, and the public halves of what using one needs. */
            recovery: routes.get('/recovery', { output: recoveryState },
                (context) => ports.device.recovery(context.principal.userId)),

            setRecovery: routes.post('/recovery', { input: recoveryVaultInput, output: recoveryState },
                (context) => ports.device.setRecovery(context.principal.userId, context.principal.sessionId, context.input)),

            clearRecovery: routes.post('/recovery/off', { output: ack }, async (context) =>
            {
                await ports.device.clearRecovery(context.principal.userId, context.principal.sessionId);
                return { ok: true };
            }),

            archive: routes.post('/recovery/archive', { input: archiveInput, output: ack }, async (context) =>
            {
                await ports.device.archive(context.principal.userId, context.input);
                return { ok: true };
            }),

            archived: routes.get('/recovery/archive', { output: archiveList },
                (context) => ports.device.archived(context.principal.userId)),

            recoveryChallenge: routes.post('/recovery/challenge', { input: recoveryChallengeInput, output: recoveryChallengeOut },
                (context) => ports.device.recoveryChallenge(context.principal.userId, context.input.deviceId)),

            restore: routes.post('/recovery/restore', { input: recoveryRestoreInput, output: recoveryRestoreOut },
                (context) => ports.device.restore(context.principal.userId, context.input))
        }))
    };
}
