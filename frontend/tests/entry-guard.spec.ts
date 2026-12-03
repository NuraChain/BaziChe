import { redirect, type GuardContext } from 'azerothjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * `/` is the onboarding: somebody not signed in stays, a signed-in reader goes on to Home once the
 * session has settled, and the old `/onboarding` address sends its links to `/`.
 */

const session = { signedIn: false };

vi.mock('../src/features/account/stores/session.store.ts', () => ({
    useSession: () => ({ ready: async () => undefined, signedIn: () => session.signedIn })
}));

const { requireAnonymous, toOnboarding } = await import('../src/features/account/lib/guards.ts');

const at = (pathname: string, query: GuardContext['query'] = {}) => ({ params: {}, pathname, query, from: null }) as unknown as GuardContext;

describe('opening the site at /', () =>
{
    beforeEach(() =>
    {
        session.signedIn = false;
    });

    it('shows the onboarding to somebody who is not signed in', async () =>
    {
        expect(await requireAnonymous(at('/'))).toBe(true);
    });

    it('takes a signed-in reader to Home', async () =>
    {
        session.signedIn = true;

        expect(await requireAnonymous(at('/'))).toEqual(redirect('/app'));
    });

    it('sends the old /onboarding address to /, its query kept', () =>
    {
        const query = { next: '/app/chats', why: 'wallet' };

        expect(toOnboarding(at('/onboarding', query))).toEqual(redirect({ pathname: '/', query }));
    });
});
