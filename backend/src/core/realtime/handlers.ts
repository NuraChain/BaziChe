import type { ClientFrame } from './frames.ts';
import type { Connection, Hub } from './hub.ts';

/** What a module's frame handler is handed beside the frame. */
export interface FrameContext
{
    hub: Hub;

    /** Runs `work` after everything this socket asked before it, one at a time. */
    inLine(work: () => Promise<void>): void;
}

/** One kind of client frame, as the module that answers it handles it. */
export interface FrameHandler<T extends ClientFrame['t']>
{
    /**
     * Whether the frame is held to its type's floor (`FRAME_FLOORS`): too many too fast count as
     * faults. Frames that carry a call's audio, its signalling or a move are not.
     */
    floored: boolean;
    handle(connection: Connection, frame: Extract<ClientFrame, { t: T }>, context: FrameContext): void;
}

/**
 * The frames modules answer, by type. The gateway keeps the connection itself (identity, ping,
 * presence, what a socket is looking at); everything a feature says over a socket is registered
 * here by that feature's `<module>.realtime.ts`.
 */
export type FrameHandlers = { [T in ClientFrame['t']]?: FrameHandler<T> };
