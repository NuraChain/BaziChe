// Signs the dev fixture account `dana.w` in through the real wallet route (Hardhat's published test key,
// which controls nothing) and saves a Playwright storage state for the audit captures.
import { chromium } from 'playwright';
import { privateKeyToAccount } from 'viem/accounts';

const BASE = 'http://127.0.0.1:3100';
const account = privateKeyToAccount('0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80');
const browser = await chromium.launch({ headless: true, executablePath: process.env.QA_CHROME });
const context = await browser.newContext({ locale: 'fa-IR' });
const ask = await context.request.post(`${ BASE }/api/auth/challenge`, { data: { address: account.address } });
if (!ask.ok()) { console.error('challenge', ask.status(), await ask.text()); process.exit(1); }
const { nonce, message } = await ask.json();
const signature = await account.signMessage({ message });
const done = await context.request.post(`${ BASE }/api/auth/wallet`, { data: { address: account.address, nonce, signature } });
console.log('wallet', done.status(), (await done.text()).slice(0, 160));
const page = await context.newPage();
await page.goto(`${ BASE }/app`, { waitUntil: 'networkidle' });
console.log('lang', await page.evaluate(() => document.documentElement.lang), 'title', await page.title());
console.log('cookies', (await context.cookies()).map((c) => c.name));
await context.storageState({ path: '.ui-design-audit/state.json' });
await browser.close();
