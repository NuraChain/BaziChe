import { createSignal } from 'azerothjs';

import { recallJson, rememberJson, remember } from '../../../shared/lib/storage.ts';

/**
 * The suggested people the reader closed, so they stay out of the suggestions on this device: out of
 * the Chats strip and out of Discover alike, which read the same list.
 *
 * The server has no word for "not this one", so the choice lives here. It is dropped at sign-out with
 * the search terms, so the next person at the keyboard does not inherit somebody else's list.
 */

export const PASSED_KEY = 'baziche.suggestions.passed';

/** Enough for anybody who closes cards; the oldest go first once there are more. */
export const PASSED_MAX = 200;

const isIds = (value: unknown): value is string[] =>
    Array.isArray(value) && value.every((entry) => typeof entry === 'string');

export function recallPassedOver(): string[]
{
    return recallJson(PASSED_KEY, isIds) ?? [];
}

// Read once, when the module loads; recallJson finds nothing where there is no storage (the server).
const [passed, setPassed] = createSignal<ReadonlySet<string>>(new Set(recallPassedOver()));

/** The people closed so far. */
export const passedOver = (): ReadonlySet<string> => passed();

export function passOver(id: string)
{
    const kept = recallPassedOver().filter((one) => one !== id);
    const next = [...kept, id].slice(-PASSED_MAX);

    rememberJson(PASSED_KEY, next);
    setPassed.set(new Set(next));
}

/** Called from the same place the search terms are dropped. */
export function forgetPassedOver()
{
    remember(PASSED_KEY, JSON.stringify([]));
    setPassed.set(new Set());
}
