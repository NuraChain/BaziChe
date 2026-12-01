import { object, enumOf, number, boolean, array, literal } from '@azerothjs/schema';
import { string } from '../../core/lib/wire.ts';
import { groupRole } from '../groups/groups.contract.ts';
import { CALL_KINDS, CALL_STATES, CALL_ENDINGS } from './calls.rules.ts';

export const answerInput = object({ id: string(), outcome: enumOf(['accepted', 'declined']) });

/**
 * Somebody in a group's voice chat (MS-D33): held until somebody lets them speak, with a hand up,
 * in its room now, and their place in the group, which the page asks before it offers to hold or
 * take them out.
 */
export const callPerson = object({
    who: string(),
    held: boolean(),
    hand: boolean(),
    here: boolean(),
    role: groupRole.optional()
});

/**
 * A call as one of the people in it reads it (MS-D30). `person` is the other one of a direct call,
 * absent once their account is gone; `rung` says a page of the callee's has it, which is when the
 * caller's card says Ringing rather than Calling; `remainingMs` is what is left of a ring by the
 * server's clock, counted from when the answer arrives. `people` is everybody in a group's voice
 * chat who has not left it, and `may.calls` whether the reader holds the calls right there, which
 * holding, letting speak, taking out and ending need.
 */
export const callView = object({
    id: string(),
    room: string(),
    kind: enumOf(CALL_KINDS),
    state: enumOf(CALL_STATES),
    ending: enumOf(CALL_ENDINGS).optional(),
    out: boolean(),
    person: string().optional(),
    people: array(callPerson).optional(),
    may: object({ calls: boolean() }).optional(),
    rung: boolean(),
    remainingMs: number({ int: true, min: 0 }).optional(),
    at: string(),
    answeredAt: string().optional(),
    endedAt: string().optional()
});

/**
 * A group's voice chat as anybody in its conversation sees it from the head (MS-D38): how many
 * are in its room, the first of them by handle, and `removed` for a reader taken out of it, who
 * cannot come back into it. Absent while none runs.
 */
export const voiceChatState = object({
    call: object({
        id: string(),
        here: number({ int: true, min: 0 }),
        faces: array(string()),
        removed: literal(true).optional()
    }).optional()
});

/** The reader's open calls, and those that ended a moment ago, newest first. */
export const callsState = object({ calls: array(callView) });

/**
 * A call the reader took part in that has ended, as their Calls tab lists it (MS-D39): the other
 * person of a call between two by handle (`with`), or the group of a voice chat by slug, whether the
 * reader rang it or began it (`out`), how it ended, when it began and how long it ran once answered.
 */
export const callRecord = object({
    id: string(),
    room: string(),
    kind: enumOf(CALL_KINDS),
    with: string().optional(),
    group: string().optional(),
    out: boolean(),
    ending: enumOf(CALL_ENDINGS),
    at: string(),
    seconds: number({ int: true, min: 0 })
});

/** The reader's calls that have ended, newest first, thirty a page, with the cursor to the next page while there is one. */
export const callHistory = object({ calls: array(callRecord), cursor: string().optional() });

export const callInput = object({ room: string({ max: 64 }) });

/** A hand up or down in a group's voice chat. */
export const callHandInput = object({ up: boolean() });

/** Somebody in a group's voice chat, by handle, held or let speak. */
export const callHoldInput = object({ id: string({ min: 1, max: 32 }), held: boolean() });

/** Somebody in a group's voice chat, by handle. */
export const callPersonInput = object({ id: string({ min: 1, max: 32 }) });
