#!/usr/bin/env node
/**
 * Capture matched Before/After screenshots for UI Design Audit.
 * Requires Playwright to be installed in the project or in
 * .ui-design-audit/tooling/node_modules.
 *
 * Usage:
 *   node .claude/skills/ui-design-audit/scripts/capture-playwright.mjs \
 *     --config .ui-design-audit/playwright.config.json
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

function arg(name, fallback = undefined) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

function fail(message) {
  console.error(`[ui-design-audit] ${message}`);
  process.exit(1);
}

async function loadPlaywright(projectRoot) {
  const candidates = [
    path.join(projectRoot, 'node_modules', 'playwright', 'index.mjs'),
    path.join(projectRoot, 'node_modules', 'playwright', 'index.js'),
    path.join(projectRoot, '.ui-design-audit', 'tooling', 'node_modules', 'playwright', 'index.mjs'),
    path.join(projectRoot, '.ui-design-audit', 'tooling', 'node_modules', 'playwright', 'index.js'),
  ];

  for (const candidate of candidates) {
    try {
      await fs.access(candidate);
      return await import(pathToFileURL(candidate).href);
    } catch {
      // Try the next supported installation location.
    }
  }

  fail(
    'Playwright was not found. Install it in the project with `npm install --save-dev playwright`, ' +
    'or in an isolated audit folder with `npm install --prefix .ui-design-audit/tooling playwright`. ' +
    'Then install Chromium with `npx playwright install chromium` (or the matching prefix command).'
  );
}

function safeName(value) {
  return String(value)
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90) || 'capture';
}

function resolveFrom(baseDir, maybePath) {
  if (!maybePath) return undefined;
  return path.isAbsolute(maybePath) ? maybePath : path.resolve(baseDir, maybePath);
}

async function captureSide(browser, side, scenario, config, configDir, outputDir, suffix) {
  if (!side || typeof side.baseURL !== 'string' || !side.baseURL.trim()) {
    throw new Error(`Scenario "${scenario.id}" is missing ${suffix}.baseURL.`);
  }

  const viewport = scenario.viewport;
  if (!viewport || !Number.isFinite(viewport.width) || !Number.isFinite(viewport.height)) {
    throw new Error(`Scenario "${scenario.id}" needs viewport.width and viewport.height.`);
  }

  const storageState = resolveFrom(configDir, side.storageState);
  const contextOptions = {
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: Number.isFinite(viewport.deviceScaleFactor) ? viewport.deviceScaleFactor : 1,
    hasTouch: viewport.hasTouch === true,
    isMobile: viewport.isMobile === true,
    ...(config.defaults?.locale ? { locale: config.defaults.locale } : {}),
    reducedMotion: 'reduce',
    ...(storageState ? { storageState } : {}),
  };

  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  const timeoutMs = Number(config.defaults?.timeoutMs) || 30000;
  page.setDefaultTimeout(timeoutMs);
  page.setDefaultNavigationTimeout(timeoutMs);

  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });

  const route = scenario.route ?? '/';
  const url = new URL(route, side.baseURL).toString();
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: timeoutMs });

  const waitForSelector = side.waitForSelector ?? scenario.waitForSelector;
  if (waitForSelector) await page.locator(waitForSelector).first().waitFor({ state: 'visible' });

  // Let web fonts and layout settle before taking comparable screenshots.
  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready;
  });
  const settleMs = Number(config.defaults?.settleMs ?? 250);
  if (settleMs > 0) await page.waitForTimeout(settleMs);

  const cssOverridesFile = resolveFrom(configDir, side.cssOverridesFile);
  if (cssOverridesFile) {
    await fs.access(cssOverridesFile);
    await page.addStyleTag({ path: cssOverridesFile });
    await page.evaluate(async () => {
      if (document.fonts?.ready) await document.fonts.ready;
    });
    if (settleMs > 0) await page.waitForTimeout(settleMs);
  }

  const fileName = `${safeName(scenario.id)}-${suffix}.png`;
  const filePath = path.join(outputDir, fileName);
  await page.screenshot({
    path: filePath,
    fullPage: config.defaults?.fullPage !== false,
    animations: 'disabled',
    caret: 'hide',
    scale: 'css',
  });

  let elementCapture = null;
  let elementCaptureError = null;
  if (scenario.selector) {
    try {
      const locator = page.locator(scenario.selector).first();
      await locator.waitFor({ state: 'visible' });
      const elementFile = `${safeName(scenario.id)}-${suffix}-element.png`;
      await locator.screenshot({
        path: path.join(outputDir, elementFile),
        animations: 'disabled',
        caret: 'hide',
        scale: 'css',
      });
      elementCapture = elementFile;
    } catch (error) {
      elementCaptureError = error.message;
    }
  }

  await context.close();
  return {
    file: fileName,
    element: elementCapture,
    elementCaptureError,
    url,
    label: side.label ?? (suffix === 'before' ? 'Before' : 'After'),
    cssOverridesFile: side.cssOverridesFile ?? null,
    pageErrors,
    consoleErrors,
  };
}

async function main() {
  const configArg = arg('--config');
  if (!configArg) fail('Pass a config file with --config <path>.');

  const configPath = path.resolve(process.cwd(), configArg);
  const configDir = path.dirname(configPath);
  const config = JSON.parse(await fs.readFile(configPath, 'utf8'));
  if (!Array.isArray(config.scenarios) || config.scenarios.length === 0) {
    fail('The config must contain a non-empty scenarios array.');
  }

  const projectRoot = process.cwd();
  const { chromium } = await loadPlaywright(projectRoot);
  const outputDir = resolveFrom(configDir, config.outputDir ?? 'screenshots');
  await fs.mkdir(outputDir, { recursive: true });

  const browser = await chromium.launch({ headless: true, ...(process.env.QA_CHROME ? { executablePath: process.env.QA_CHROME } : {}) });
  const captures = [];
  const errors = [];

  try {
    for (const scenario of config.scenarios) {
      if (!scenario.id) throw new Error('Every scenario needs a stable id.');
      if (!scenario.before || !scenario.after) {
        throw new Error(`Scenario "${scenario.id}" must define both before and after browser configurations.`);
      }

      console.log(`[ui-design-audit] Capturing ${scenario.id} (${scenario.viewport?.name ?? 'viewport'})`);
      let before;
      let after;
      try {
        before = await captureSide(browser, scenario.before, scenario, config, configDir, outputDir, 'before');
      } catch (error) {
        errors.push({ scenarioId: scenario.id, side: 'before', message: error.message });
      }
      try {
        after = await captureSide(browser, scenario.after, scenario, config, configDir, outputDir, 'after');
      } catch (error) {
        errors.push({ scenarioId: scenario.id, side: 'after', message: error.message });
      }

      captures.push({
        id: scenario.id,
        findingIds: scenario.findingIds ?? [],
        route: scenario.route ?? '/',
        state: scenario.state ?? 'default',
        viewport: scenario.viewport,
        before: before?.file ?? null,
        beforeLabel: before?.label ?? 'Before unavailable',
        after: after?.file ?? null,
        afterLabel: after?.label ?? 'After unavailable',
        beforeElement: before?.element ?? null,
        afterElement: after?.element ?? null,
        selector: scenario.selector ?? null,
        elementCaptureError: [before?.elementCaptureError, after?.elementCaptureError].filter(Boolean),
        afterType: scenario.after.afterType ?? (scenario.after.cssOverridesFile ? 'proposed-preview' : 'rendered-after'),
        beforeUrl: before?.url ?? null,
        afterUrl: after?.url ?? null,
        pageErrors: [...(before?.pageErrors ?? []), ...(after?.pageErrors ?? [])],
        consoleErrors: [...(before?.consoleErrors ?? []), ...(after?.consoleErrors ?? [])],
        notes: scenario.notes ?? '',
      });
    }
  } finally {
    await browser.close();
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    tool: 'Playwright',
    outputDirectory: '.',
    captures,
    errors,
  };
  const manifestPath = path.join(outputDir, 'capture-manifest.json');
  await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  console.log(`[ui-design-audit] Wrote ${path.relative(projectRoot, manifestPath)}`);
  if (errors.length) {
    console.warn(`[ui-design-audit] ${errors.length} after-capture(s) failed. They are recorded in the manifest; do not present them as verified after screenshots.`);
  }
}

main().catch(error => fail(error.stack ?? error.message));
