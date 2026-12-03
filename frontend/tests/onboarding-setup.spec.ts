import { describe, expect, it } from 'vitest';

import type { Account } from '../src/shared/api/api.ts';
import { setUp } from '../src/features/account/pages/onboarding.page.ts';

const ADDRESS = '0x1234567890abcdef1234567890abcdef1234abcd';

const account = (fields: Partial<Account>): Account => ({
    id: 'u1', handle: '123456', displayName: '0x1234…abcd', bio: '', hue: 10, isMinor: false, address: ADDRESS, ...fields
});

describe('an account this browser made before', () =>
{
    it('is set up once it has a name of its own or a picture, and is then only signed back in', () =>
    {
        expect(setUp(account({ displayName: 'Sara' }))).toBe(true);
        expect(setUp(account({ avatar: 'http://localhost:3100/avatars/a.webp' }))).toBe(true);
    });

    it('is not, while it still has the short address the server first named it, so the page finishes it', () =>
    {
        expect(setUp(account({}))).toBe(false);
    });
});
