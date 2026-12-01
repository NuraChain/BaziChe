import type { FrameHandlers } from '../../core/realtime/handlers.ts';

/** Somebody typing in a conversation, told to the others in it. Held to its floor like the presence frames. */
export function chatFrames(): FrameHandlers
{
    return {
        typing: { floored: true, handle: (connection, frame, { hub }) => hub.typingIn(connection, frame.id) }
    };
}
