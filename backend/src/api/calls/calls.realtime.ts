import type { FrameHandlers } from '../../core/realtime/handlers.ts';

/**
 * A call's voice over the socket: who is talking and muted, the WebRTC signalling between two
 * people in a room, and the audio itself where it is relayed. None is held to a floor; each has a
 * budget of its own (`FRAME_BUDGETS`).
 */
export function callFrames(): FrameHandlers
{
    return {
        voice: { floored: false, handle: (connection, frame, { hub }) => hub.voice(connection, frame.room, frame.on, frame.muted, frame.opus) },
        sound: { floored: false, handle: (connection, frame, { hub }) => hub.sound(connection, frame.room, frame.to, frame.codec, frame.at, frame.data) },
        signal: { floored: false, handle: (connection, frame, { hub }) => hub.signal(connection, frame.room, frame.to, frame.join, frame.kind, frame.data) }
    };
}
