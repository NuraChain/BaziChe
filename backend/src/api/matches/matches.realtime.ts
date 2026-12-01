import { HttpError } from '@azerothjs/http';
import type { Logger } from '@azerothjs/logger';

import { ack, refused, type ClientFrame } from '../../core/realtime/frames.ts';
import type { FrameHandlers } from '../../core/realtime/handlers.ts';
import type { Connection, Hub } from '../../core/realtime/hub.ts';
import { matchPlayInput } from './matches.schema.ts';
import type { MatchPort } from './matches.types.ts';

interface PlayDeps
{
    ports: { match: MatchPort };
    hub: Hub;
    log: Logger;
}

const whole = (raw: unknown, parsed: unknown): boolean =>
{
    if (typeof raw !== 'object' || raw === null)
    {
        return raw === parsed;
    }

    if (typeof parsed !== 'object' || parsed === null || Array.isArray(raw) !== Array.isArray(parsed))
    {
        return false;
    }

    const kept = parsed as Record<string, unknown>;

    return Object.keys(raw).every((key) => Object.hasOwn(kept, key) && whole((raw as Record<string, unknown>)[key], kept[key]));
};

export const refusalOf = (error: unknown): { status: number; code: string; message: string } =>
    error instanceof HttpError && error.expose
        ? { status: error.status, code: error.code, message: error.message }
        : { status: 500, code: 'internal', message: 'Something went wrong.' };

async function playOver(deps: PlayDeps, connection: Connection, frame: Extract<ClientFrame, { t: 'play' }>)
{
    const raw = { key: frame.key, ...(frame.rev === undefined ? {} : { rev: frame.rev }), play: frame.play };
    const input = matchPlayInput.safeParse(raw);

    if (!input.ok || !whole(raw, input.value))
    {
        deps.hub.reply(connection, (n) => refused(n, frame.key, frame.match, {
            status: 422,
            code: 'validation-failed',
            message: 'That is not a move in this game.'
        }));
        return;
    }

    try
    {
        const answer = await deps.ports.match.play(connection.userId, frame.match, input.value);
        deps.hub.reply(connection, (n) => ack(n, frame.key, answer.match, answer.applied, answer.events, answer.actionRev));
    }
    catch (error)
    {
        const refusal = refusalOf(error);

        if (refusal.status === 500)
        {
            deps.log.error('realtime play failed', { connection: connection.id, error });
        }

        deps.hub.reply(connection, (n) => refused(n, frame.key, frame.match, refusal));
    }
}

/** A move sent over the socket: checked as the route would check it, played, and answered on the same socket, one at a time per socket. */
export function matchFrames(ports: { match: MatchPort }, log: Logger): FrameHandlers
{
    return {
        play: {
            floored: false,
            handle: (connection, frame, { hub, inLine }) => inLine(() => playOver({ ports, hub, log }, connection, frame))
        }
    };
}
