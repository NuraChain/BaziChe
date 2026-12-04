import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const browser = await chromium.launch({ headless: true, executablePath: process.env.QA_CHROME });
const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
await p.goto(pathToFileURL(path.resolve('report.html')).href, { waitUntil: 'load' });
const info = await p.evaluate(() => ({
    title: document.title,
    imgs: document.images.length,
    broken: [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).length,
    findings: document.querySelectorAll('article.finding').length,
    pairs: document.querySelectorAll('article.shot-pair').length,
    sections: [...document.querySelectorAll('h2')].map((h) => h.textContent.trim()),
    filters: document.querySelectorAll('button, select, input').length
}));
console.log(JSON.stringify(info, null, 1), errors);
await p.screenshot({ path: '.ui-design-audit/report-top.png' });
await browser.close();
