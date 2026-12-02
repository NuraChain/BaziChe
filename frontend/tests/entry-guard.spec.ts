import { redirect } from 'azerothjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * `/` has no page of its own: the guard sends a signed-in reader to Home and anybody else to the
 * onboarding, once the session has settled.
 */

const session = { signedIn: false };

vi.mock('../src/features/account/stores/session.store.ts', () => ({
    useSession: () => ({ ready: async () => undefined, signedIn: () => session.signedIn })
}));

const { enter } = await import('../src/features/account/lib/guards.ts');

describe('opening the site at /', () =>
{
    beforeEach(() =>
    {
        session.signedIn = false;
    });

    it('takes somebody who is not signed in to the onboarding', async () =>
    {
        expect(await enter()).toEqual(redirect('/onboarding'));
    });

    it('takes a signed-in reader to Home', async () =>
    {
        session.signedIn = true;

        expect(await enter()).toEqual(redirect('/app'));
    });
});
