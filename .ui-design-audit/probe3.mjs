import { chromium } from 'playwright';
const browser = await chromium.launch({ headless: true, executablePath: process.env.QA_CHROME });
const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, locale: 'fa-IR', reducedMotion: 'reduce' });
const p = await c.newPage();
await p.goto('http://127.0.0.1:3100/', { waitUntil: 'networkidle' });
await p.waitForTimeout(1500);
const b = p.locator('button', { hasText: 'شروع بازی' }).first();
console.log(JSON.stringify(await b.evaluate((el) =>
{
    const out = [];
    for (let n = el.parentElement, i = 0; n && i < 3; n = n.parentElement, i++)
    {
        const pick = (s) => ({ content: s.content, bg: s.backgroundImage.slice(0, 200), inset: [s.top, s.right, s.bottom, s.left].join(' '), mask: (s.maskImage || s.webkitMaskImage || '').slice(0, 120), anim: s.animationName, shadow: s.boxShadow.slice(0, 160), radius: s.borderRadius, filter: s.filter });
        out.push({ tag: n.tagName, cls: n.className, self: pick(getComputedStyle(n)), before: pick(getComputedStyle(n, '::before')), after: pick(getComputedStyle(n, '::after')), rect: n.getBoundingClientRect().toJSON() });
    }
    return out;
}), null, 1));
const wrap = b.locator('xpath=..');
await wrap.screenshot({ path: '.ui-design-audit/baseline/onboarding-cta-wrap.png' });
await browser.close();
