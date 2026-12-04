import { chromium } from 'playwright';
const browser = await chromium.launch({ headless: true, executablePath: process.env.QA_CHROME });
for (const motion of ['reduce', 'no-preference'])
{
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, locale: 'fa-IR', reducedMotion: motion });
    const p = await c.newPage();
    await p.goto('http://127.0.0.1:3100/', { waitUntil: 'networkidle' });
    await p.waitForTimeout(1500);
    const b = p.locator('button', { hasText: 'شروع بازی' }).first();
    await b.screenshot({ path: `.ui-design-audit/baseline/onboarding-cta-${ motion }.png` });
    console.log(motion, await b.evaluate((el) => { const cs = getComputedStyle(el); const a = getComputedStyle(el, '::before'); const z = getComputedStyle(el, '::after'); return { cls: el.className, shadow: cs.boxShadow, outline: cs.outline, before: [a.content, a.background.slice(0, 160), a.inset, a.animationName], after: [z.content, z.background.slice(0, 160), z.inset, z.animationName] }; }));
    await c.close();
}
await browser.close();
