import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';
import { App, json, pipeline } from '@azerothjs/http';

import {
    isSignIn,
    routedPath,
    SIGN_IN_LEAST,
    SIGN_IN_SHARE,
    signInLimit,
    signInRateLimit
} from '../rate-limit.ts';

/**
 * The QA matrix caught this the hard way: a global limiter metered every static asset, so 600
 * scripted page loads produced 808 console errors and 377 pages that never booted far enough to
 * render a `main` landmark. The limiter was working; it was pointed at the wrong thing.
 */

const hit = (handler: { handle(request: Request): Promise<Response> }, path: string) =>
    handler.handle(new Request(`http://local${ path }`, {
        headers: { 'x-forwarded-for': '203.0.113.7' }
    }));

describe('a path the router reads another way', () =>
{
    it('is decided on the path the router routes, each segment decoded', () =>
    {
        expect(routedPath('/%61pi/thing')).toBe('/api/thing');
        expect(routedPath('/%61%70%69/auth/%63hallenge')).toBe('/api/auth/challenge');
        expect(routedPath('/api/auth/challenge/')).toBe('/api/auth/challenge');
        expect(routedPath('/api/%zz')).toBe('/api/%zz');
        expect(routedPath('/')).toBe('/');
        expect(routedPath('/apiary')).toBe('/apiary');
    });

});

describe('the sign-in budget', () =>
{
    const signingIn = (apiLimit: number) =>
    {
        const app = new App();
        app.post('/api/auth/challenge', () => json({ ok: true }));
        app.post('/api/auth/wallet', () => json({ ok: true }));
        app.get('/api/thing', () => json({ ok: true }));
        return pipeline(
            app,
            signInRateLimit({ apiLimit, trustProxy: true })
        );
    };

    const post = (handler: ReturnType<typeof signingIn>, path: string) =>
        handler.handle(new Request(`http://local${ path }`, {
            method: 'POST',
            body: '{}',
            headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.7' }
        }));

    it('is a twentieth of the api ceiling, and never under ten', () =>
    {
        expect(signInLimit(600)).toBe(30);
        expect(signInLimit(20_000)).toBe(1_000);
        expect(signInLimit(100)).toBe(SIGN_IN_LEAST);
        expect(signInLimit((SIGN_IN_LEAST + 1) * SIGN_IN_SHARE)).toBe(SIGN_IN_LEAST + 1);
    });

    it('counts the two routes a signed-out caller makes rows with, and nothing else', () =>
    {
        expect(isSignIn('/api/auth/challenge')).toBe(true);
        expect(isSignIn('/api/auth/wallet')).toBe(true);
        expect(isSignIn('/api/auth/me')).toBe(false);
        expect(isSignIn('/api/auth/challenges')).toBe(false);
        expect(isSignIn('/api/devices/challenge')).toBe(false);
    });

    it('refuses a sign-in past its share, however it is spelled, while the rest of the api answers', async () =>
    {
        const handler = signingIn(600);

        for (let attempt = 0; attempt < 15; attempt += 1)
        {
            expect((await post(handler, '/api/auth/challenge')).status).toBe(200);
            expect((await post(handler, '/api/auth/wallet')).status).toBe(200);
        }

        expect((await post(handler, '/api/auth/challenge')).status).toBe(429);
        expect((await post(handler, '/api/auth/wallet')).status).toBe(429);
        expect((await post(handler, '/api/auth/%63hallenge/')).status).toBe(429);
        expect((await hit(handler, '/api/thing')).status).toBe(200);
    });

    it('is put on the server from the number the proxy meters /api with, and nothing else of it', () =>
    {
        const main = readFileSync(fileURLToPath(new URL('../../../start/http.ts', import.meta.url)), 'utf8');

        expect(main).not.toContain('apiRateLimit(');
        expect(main).toContain('signInRateLimit({ apiLimit: config.apiRateMax,');
    });
});

