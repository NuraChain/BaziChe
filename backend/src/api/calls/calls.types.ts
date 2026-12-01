import type { Infer } from '@azerothjs/schema';
import type { callView, voiceChatState, callsState, callRecord, callHistory } from './calls.schema.ts';

export type CallView = Infer<typeof callView>;

export type VoiceChatState = Infer<typeof voiceChatState>;

export type CallsState = Infer<typeof callsState>;

export type CallRecord = Infer<typeof callRecord>;

export type CallHistory = Infer<typeof callHistory>;

/** Calls between people and a group's voice chat (MS-D28 to MS-D39): each answers the call as the reader now stands in it. */
export interface CallPort
{
    state(me: string): Promise<CallsState>;
    view(me: string, callId: string): Promise<CallView>;

    /** A friend rung in a direct conversation, or a group's voice chat begun or joined in its room. */
    ring(me: string, room: string): Promise<CallView>;
    join(me: string, callId: string): Promise<CallView>;
    accept(me: string, callId: string): Promise<CallView>;
    decline(me: string, callId: string): Promise<CallView>;
    hangUp(me: string, callId: string): Promise<CallView>;

    /** A group's voice chat ended for everybody in it. */
    end(me: string, callId: string): Promise<CallView>;

    /** The reader's hand up or down in a group's voice chat. */
    hand(me: string, callId: string, up: boolean): Promise<CallView>;

    /** Somebody in a group's voice chat held, or let speak, by its group's staff. */
    hold(me: string, callId: string, handle: string, held: boolean): Promise<CallView>;

    /** Everybody ranked below the reader in a group's voice chat held at once. */
    holdAll(me: string, callId: string): Promise<CallView>;

    /** Somebody taken out of a group's voice chat for good. */
    remove(me: string, callId: string, handle: string): Promise<CallView>;

    /** The voice chat running in a group's room, as its members see it from the head. */
    room(me: string, room: string): Promise<VoiceChatState>;

    /** The reader's calls that have ended, newest first, a page at a time (MS-D39). */
    history(me: string, cursor: string | null): Promise<CallHistory>;
}
