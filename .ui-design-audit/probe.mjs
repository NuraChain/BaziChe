import { chromium } from 'playwright';
const BASE = 'http://127.0.0.1:3100';
const browser = await chromium.launch({ headless: true, executablePath: process.env.QA_CHROME });
const ctx = async (w, h, touch, signed = true) => browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch && w < 500, locale: 'fa-IR', reducedMotion: 'reduce', ...(signed ? { storageState: '.ui-design-audit/state.json' } : {}) });
const open = async (c, route) => { const p = await c.newPage(); await p.goto(BASE + route, { waitUntil: 'networkidle' }); await p.waitForTimeout(1000); return p; };
const out = {};
{ const c = await ctx(390, 844, true); const p = await open(c, '/app/games');
  out.games = await p.evaluate(() => {
    const vh = innerHeight;
    const prim = [...document.querySelectorAll('a,button')].filter(b => /bg-accent|primary/.test(b.className) && b.getBoundingClientRect().height > 0);
    const inView = prim.filter(b => { const r = b.getBoundingClientRect(); return r.bottom > 0 && r.top < vh; });
    const play = prim.find(b => b.closest('article'));
    const cs = play ? getComputedStyle(play) : null;
    const status = [...document.querySelectorAll('p, div, ul')].find(e => e.textContent.includes('میز باز') && e.children.length < 8 && e.getBoundingClientRect().height < 40);
    const title = document.querySelector('article a.title');
    const tr = title?.getBoundingClientRect();
    const seat = document.querySelector('article [class*="rounded-full"]');
    return { primaries: prim.length, primariesInView: inView.map(b => b.textContent.trim()), playClass: play?.className, playBg: cs?.backgroundImage || cs?.backgroundColor, playH: play?.getBoundingClientRect().height,
      status: status ? { html: status.outerHTML.slice(0, 900), text: status.textContent, font: getComputedStyle(status).fontSize } : null,
      title: title ? { cls: title.className, h: tr.height, w: tr.width, after: getComputedStyle(title, '::after').content, before: getComputedStyle(title, '::before').content } : null,
      seat: seat ? seat.outerHTML.slice(0, 500) : null };
  }); await c.close(); }
{ const c = await ctx(390, 844, true); const p = await open(c, '/app/me');
  out.profile = await p.evaluate(() => { const e = [...document.querySelectorAll('*')].find(n => n.children.length < 4 && /از/.test(n.textContent) && /۵/.test(n.textContent) && n.textContent.length < 30); return e ? { html: e.outerHTML.slice(0, 400), text: e.textContent } : null; }); await c.close(); }
{ const c = await ctx(1440, 900, false); const p = await open(c, '/app/chats');
  out.chatsTabs = await p.evaluate(() => { const tl = document.querySelector('[role=tablist]'); const r = tl.getBoundingClientRect(); return { tablist: { w: r.width, scrollW: tl.scrollWidth, cls: tl.className.slice(0, 200) }, tabs: [...tl.querySelectorAll('[role=tab]')].map(t => { const q = t.getBoundingClientRect(); return { text: t.textContent.trim(), left: Math.round(q.left), right: Math.round(q.right), clipped: q.left < r.left - 0.5 || q.right > r.right + 0.5 }; }) }; }); await c.close(); }
{ const c = await ctx(390, 844, true); const p = await open(c, '/app');
  out.home = await p.evaluate(() => { const page = document.querySelector('.page'); const main = document.getElementById('app-main'); const kids = page ? page.getBoundingClientRect() : null; const content = page?.firstElementChild?.getBoundingClientRect(); return { h1: document.querySelectorAll('h1').length, headings: [...document.querySelectorAll('h1,h2,h3')].map(h => h.textContent.trim()), mainH: main.getBoundingClientRect().height, contentH: content?.height, strip: (() => { const s = document.querySelector('[data-strip], [role=region]'); return null; })() }; });
  out.strip = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.includes('روشن کن')); let n = b; while (n && n.parentElement && n.parentElement.getBoundingClientRect().width < innerWidth - 1) n = n.parentElement; const box = n?.parentElement ?? n; const r = box.getBoundingClientRect(); const t = [...box.querySelectorAll('p,span')].find(x => x.textContent.includes('نوبتت')); return { h: r.height, top: r.top, btnCls: b.className.slice(0, 160), textLines: t ? Math.round(t.getBoundingClientRect().height / parseFloat(getComputedStyle(t).lineHeight)) : null, textSize: t && getComputedStyle(t).fontSize }; });
  await c.close(); }
{ const c = await ctx(390, 844, true, false); const p = await open(c, '/');
  out.onboarding = await p.evaluate(() => { const l = [...document.querySelectorAll('label, span, p')].find(e => e.textContent.includes('بعداً')); return l ? { text: l.textContent.trim(), html: l.outerHTML.slice(0, 300) } : null; });
  await c.close(); }
console.log(JSON.stringify(out, null, 1));
await browser.close();
