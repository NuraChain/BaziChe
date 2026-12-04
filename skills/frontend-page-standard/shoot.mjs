// The screenshots a page passes before it is done (`frontend-page-standard`, section 6), from the
// running dev server: node skills/frontend-page-standard/shoot.mjs http://127.0.0.1:3100/ <folder>
//
// When Playwright's own browser is not downloaded, PAGE_CHROMIUM names a chrome.exe to use instead
// (one under %LOCALAPPDATA%/ms-playwright does).
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { chromium } from 'playwright';

const [url, folder] = process.argv.slice(2);

if (url === undefined || folder === undefined)
{
    console.error('usage: node shoot.mjs <url> <folder>');
    process.exit(1);
}

mkdirSync(folder, { recursive: true });

const SHOTS = [
    { name: 'phone', width: 390, height: 844, locale: 'en-US' },
    { name: 'small-phone', width: 360, height: 640, locale: 'en-US' },
    { name: 'desktop', width: 1440, height: 900, locale: 'en-US' },
    { name: 'persian', width: 390, height: 844, locale: 'fa-IR' },
    { name: 'error', width: 390, height: 844, locale: 'en-US', act: 'submit' },
    { name: 'longest', width: 390, height: 844, locale: 'en-US', act: 'fill' }
];

const browser = await chromium.launch(process.env.PAGE_CHROMIUM === undefined ? {} : { executablePath: process.env.PAGE_CHROMIUM });

for (const shot of SHOTS)
{
    const context = await browser.newContext({ viewport: { width: shot.width, height: shot.height }, locale: shot.locale });
    const page = await context.newPage();

    await page.goto(url, { waitUntil: 'networkidle' });

    if (shot.act === 'submit')
    {
        // The primary pressed with nothing typed: every field's error shows.
        await page.locator('button[type=submit]').first().click();
    }

    if (shot.act === 'fill')
    {
        // Every capped field filled to its cap with the widest letter.
        for (const field of await page.locator('input[maxlength]').all())
        {
            await field.fill('W'.repeat(Number(await field.getAttribute('maxlength'))));
        }
    }

    await page.waitForTimeout(500);
    await page.screenshot({ path: join(folder, `${ shot.name }.png`), fullPage: true });
    await context.close();
    console.log(join(folder, `${ shot.name }.png`));
}

await browser.close();
