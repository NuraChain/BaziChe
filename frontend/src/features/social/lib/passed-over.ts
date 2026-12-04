import { recallJson, rememberJson, remember } from '../../../shared/lib/storage.ts';

/**
 * The suggested people the reader closed, so they stay out of the suggestions on this device.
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

export function passOver(id: string)
{
    const kept = recallPassedOver().filter((one) => one !== id);

    rememberJson(PASSED_KEY, [...kept, id].slice(-PASSED_MAX));
}

/** Called from the same place the search terms are dropped. */
export function forgetPassedOver()
{
    remember(PASSED_KEY, JSON.stringify([]));
}
