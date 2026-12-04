// Measures five pages at mobile, tablet and desktop with Playwright: screenshots by scroll segment, and
// element-level checks against the rules in skills/frontend-design/SKILL.md (4px grid, type scale,
// 44px touch targets, overflow, contrast, accessible names). Writes measurements.json.
import fs from 'node:fs/promises';
import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:3100';
const OUT = '.ui-design-audit/baseline';
const PAGES = [
    { id: 'onboarding', route: '/', signedIn: false },
    { id: 'home', route: '/app', signedIn: true },
    { id: 'games', route: '/app/games', signedIn: true },
    { id: 'chats', route: '/app/chats', signedIn: true },
    { id: 'profile', route: '/app/me', signedIn: true }
];
const VIEWPORTS = [
    { name: 'mobile', width: 390, height: 844, hasTouch: true, isMobile: true },
    { name: 'tablet', width: 768, height: 1024, hasTouch: true, isMobile: false },
    { name: 'desktop', width: 1440, height: 900, hasTouch: false, isMobile: false }
];

await fs.mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.QA_CHROME });
const results = [];

for (const page of PAGES)
{
    for (const vp of VIEWPORTS)
    {
        const context = await browser.newContext({
            viewport: { width: vp.width, height: vp.height },
            hasTouch: vp.hasTouch,
            isMobile: vp.isMobile,
            deviceScaleFactor: 1,
            locale: 'fa-IR',
            reducedMotion: 'reduce',
            ...(page.signedIn ? { storageState: '.ui-design-audit/state.json' } : {})
        });
        const tab = await context.newPage();
        const errors = [];
        tab.on('pageerror', (e) => errors.push(e.message));
        tab.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
        await tab.goto(BASE + page.route, { waitUntil: 'networkidle' }).catch(() => {});
        await tab.evaluate(async () => { await document.fonts?.ready; });
        await tab.waitForTimeout(1200);

        const shots = [];
        const segments = await tab.evaluate(() =>
        {
            const scroller = document.querySelector('.page') ?? document.scrollingElement;
            return Math.min(3, Math.ceil(scroller.scrollHeight / scroller.clientHeight));
        });
        const data = await tab.evaluate(measure, { coarse: vp.hasTouch });
        for (let i = 0; i < segments; i++)
        {
            await tab.evaluate((index) =>
            {
                const scroller = document.querySelector('.page') ?? document.scrollingElement;
                scroller.scrollTo({ top: index * scroller.clientHeight * 0.9, behavior: 'instant' });
            }, i);
            await tab.waitForTimeout(300);
            const file = `${ page.id }-${ vp.name }-${ i + 1 }.png`;
            await tab.screenshot({ path: `${ OUT }/${ file }`, animations: 'disabled', caret: 'hide' });
            shots.push(file);
        }
        results.push({ page: page.id, route: page.route, finalUrl: tab.url(), viewport: vp, shots, errors, ...data });
        console.log(page.id, vp.name, 'shots', shots.length, 'issues', Object.fromEntries(Object.entries(data).map(([k, v]) => [k, Array.isArray(v) ? v.length : v])));
        await context.close();
    }
}

await fs.writeFile('.ui-design-audit/measurements.json', JSON.stringify(results, null, 2));
await browser.close();

function measure({ coarse })
{
    const SCALE = [11, 12, 13, 14, 15, 16, 17, 20, 24, 30, 38];
    const px = (v) => Number.parseFloat(v) || 0;
    const visible = (el) =>
    {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05;
    };
    const path = (el) =>
    {
        const parts = [];
        let node = el;
        for (let i = 0; node && node.nodeType === 1 && i < 4; i++, node = node.parentElement)
        {
            let part = node.tagName.toLowerCase();
            if (node.id) { part += '#' + node.id; parts.unshift(part); break; }
            const label = node.getAttribute('aria-label');
            if (label && i === 0) part += `[aria-label="${ label }"]`;
            const cls = typeof node.className === 'string' ? node.className.split(/\s+/).filter((c) => c && !c.includes(':') && !c.includes('[')).slice(0, 3).join('.') : '';
            if (cls) part += '.' + cls;
            parts.unshift(part);
        }
        return parts.join(' > ');
    };
    const text = (el) => (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50);
    const all = [...document.querySelectorAll('body *')].filter((el) => !el.closest('[aria-hidden="true"], .sr-only, svg') && visible(el));
    const vw = document.documentElement.clientWidth;

    // Overflow: the document, and visible boxes past the viewport edge that no scroller holds.
    const docOverflow = document.scrollingElement.scrollWidth - vw;
    const scrolledX = (el) =>
    {
        for (let n = el.parentElement; n; n = n.parentElement)
        {
            const o = getComputedStyle(n).overflowX;
            if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') return true;
        }
        return false;
    };
    const overflow = all.filter((el) => { const r = el.getBoundingClientRect(); return (r.right > vw + 1 || r.left < -1) && !scrolledX(el); })
        .slice(0, 12).map((el) => { const r = el.getBoundingClientRect(); return { el: path(el), text: text(el), left: Math.round(r.left), right: Math.round(r.right), vw }; });

    // Touch targets: pressables under 44px (with an absolute ::before widening counted).
    const pressables = all.filter((el) => el.matches('a[href], button, [role="button"], [role="tab"], input:not([type="hidden"]), select, textarea, summary, label[for]'));
    const hit = (el) =>
    {
        const r = el.getBoundingClientRect();
        let w = r.width, h = r.height;
        const b = getComputedStyle(el, '::before');
        if (b.content !== 'none' && b.position === 'absolute')
        {
            w = Math.max(w, w - px(b.left) - px(b.right));
            h = Math.max(h, h - px(b.top) - px(b.bottom));
        }
        return { w: Math.round(w * 10) / 10, h: Math.round(h * 10) / 10 };
    };
    const smallTargets = coarse ? pressables.map((el) => ({ el, ...hit(el) })).filter((t) => t.w < 44 || t.h < 44)
        .filter((t) => !t.el.closest('nav[data-island]') || t.h < 40)
        .slice(0, 25).map((t) => ({ el: path(t.el), text: text(t.el), w: t.w, h: t.h })) : [];

    // Accessible names.
    const unnamed = pressables.filter((el) => el.matches('button, a[href], [role="button"]') && !(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.textContent.trim() || el.getAttribute('title') || el.querySelector('img[alt]:not([alt=""])')))
        .slice(0, 10).map((el) => ({ el: path(el) }));

    // Type sizes off the scale, among elements that carry their own text.
    const ownText = all.filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
    const offScale = new Map();
    for (const el of ownText)
    {
        const size = px(getComputedStyle(el).fontSize);
        if (!SCALE.includes(Math.round(size * 100) / 100) && !el.closest('[data-art], canvas'))
        {
            const key = String(size);
            if (!offScale.has(key)) offScale.set(key, []);
            if (offScale.get(key).length < 4) offScale.get(key).push({ el: path(el), text: text(el) });
        }
    }

    // Spacing off the 2px half-step grid (padding, margin, gap).
    const offGrid = [];
    for (const el of all)
    {
        const cs = getComputedStyle(el);
        for (const prop of ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft', 'rowGap', 'columnGap'])
        {
            const v = px(cs[prop]);
            if (v !== 0 && Math.abs(v) % 2 > 0.05 && Math.abs(v) % 2 < 1.95 && offGrid.length < 30)
            {
                offGrid.push({ el: path(el), prop, value: cs[prop], text: text(el).slice(0, 30) });
            }
        }
    }

    // Contrast of small text against the nearest opaque background (approximate: ignores translucent layers and images).
    const rgb = (s) => { const m = s.match(/[\d.]+/g); return m ? m.map(Number) : [0, 0, 0, 1]; };
    const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const bgOf = (el) =>
    {
        for (let n = el; n; n = n.parentElement)
        {
            const c = rgb(getComputedStyle(n).backgroundColor);
            if ((c[3] ?? 1) > 0.9) return c;
        }
        return rgb(getComputedStyle(document.body).backgroundColor);
    };
    const lowContrast = [];
    for (const el of ownText)
    {
        const cs = getComputedStyle(el);
        const fg = rgb(cs.color);
        if ((fg[3] ?? 1) < 0.5 || el.closest('button[disabled], [aria-disabled="true"]')) continue;
        const a = lum(fg), b = lum(bgOf(el));
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        const large = px(cs.fontSize) >= 18.66 || (px(cs.fontSize) >= 14 && Number(cs.fontWeight) >= 700);
        if (ratio < (large ? 3 : 4.5) && lowContrast.length < 15)
        {
            lowContrast.push({ el: path(el), text: text(el).slice(0, 30), ratio: Math.round(ratio * 100) / 100, color: cs.color, size: cs.fontSize });
        }
    }

    const h1 = [...document.querySelectorAll('h1')].filter(visible).map((el) => text(el));
    const inputsSmall = all.filter((el) => el.matches('input, textarea, select') && px(getComputedStyle(el).fontSize) < 16).map((el) => ({ el: path(el), size: getComputedStyle(el).fontSize }));

    // Controls: height of every visible button/link styled as a control, for consistency.
    const controlHeights = {};
    for (const el of pressables.filter((el) => el.matches('button, a[href]')))
    {
        const h = Math.round(el.getBoundingClientRect().height);
        controlHeights[h] = (controlHeights[h] ?? 0) + 1;
    }

    return {
        docOverflow,
        overflow,
        smallTargets,
        unnamed,
        offScale: [...offScale.entries()].map(([size, items]) => ({ size, items })),
        offGrid,
        lowContrast,
        h1,
        inputsSmall,
        controlHeights,
        title: document.title,
        dir: document.documentElement.dir
    };
}
