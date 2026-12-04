#!/usr/bin/env node
/** Build a self-contained, offline-friendly report.html from audit JSON + Playwright captures. */
import fs from 'node:fs/promises';
import path from 'node:path';

function parseArgs() {
  const result = { input: 'ui-audit-results.json', output: 'report.html' };
  for (let i = 2; i < process.argv.length; i += 1) {
    const key = process.argv[i];
    if (key === '--input' && process.argv[i + 1]) result.input = process.argv[++i];
    else if (key === '--output' && process.argv[i + 1]) result.output = process.argv[++i];
    else if (key === '--help' || key === '-h') {
      console.log('Usage: node build-report.mjs --input <audit.json> --output <report.html>');
      process.exit(0);
    } else {
      throw new Error(`Unknown or incomplete argument: ${key}`);
    }
  }
  return result;
}

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));

function formatDate(value) {
  if (!value) return 'Not specified';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

function pretty(value) {
  if (Array.isArray(value)) return value.join(', ');
  if (value && typeof value === 'object') return JSON.stringify(value, null, 2);
  return value == null || value === '' ? 'Not specified' : String(value);
}

async function imageData(value, baseDir) {
  if (!value) return null;
  if (String(value).startsWith('data:image/')) return value;
  const filePath = path.isAbsolute(value) ? value : path.resolve(baseDir, value);
  try {
    const bytes = await fs.readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg'
      : ext === '.webp' ? 'image/webp'
      : ext === '.gif' ? 'image/gif'
      : ext === '.svg' ? 'image/svg+xml'
      : 'image/png';
    return `data:${mime};base64,${bytes.toString('base64')}`;
  } catch (error) {
    return { missing: true, path: value, reason: error.code ?? error.message };
  }
}

function sectionList(items, emptyText = 'No items recorded.') {
  if (!Array.isArray(items) || items.length === 0) return `<p class="muted">${escapeHtml(emptyText)}</p>`;
  return `<ul>${items.map(item => {
    if (typeof item === 'string') return `<li>${escapeHtml(item)}</li>`;
    return `<li><strong>${escapeHtml(item.title ?? item.label ?? item.id ?? 'Note')}</strong>${item.description ? ` — ${escapeHtml(item.description)}` : ''}${item.detail ? `<div class="muted">${escapeHtml(item.detail)}</div>` : ''}</li>`;
  }).join('')}</ul>`;
}

function findingCard(finding, screenshotById) {
  const screenshot = finding.screenshotId ? screenshotById.get(finding.screenshotId) : null;
  const severity = String(finding.severity ?? 'note').toLowerCase();
  const actual = escapeHtml(pretty(finding.actual));
  const expected = escapeHtml(pretty(finding.expected ?? finding.reference));
  const detailRows = [
    ['Actual', actual], ['Expected / reference', expected], ['Delta', escapeHtml(pretty(finding.delta))],
    ['Rule source', escapeHtml(pretty(finding.source))], ['Status', escapeHtml(pretty(finding.status))],
  ].filter(([, value]) => value !== 'Not specified');
  return `<article class="finding" data-severity="${escapeHtml(severity)}" data-search="${escapeHtml([finding.id, finding.category, finding.selector, finding.route, finding.property, finding.recommendation].join(' ').toLowerCase())}">
    <div class="finding-head"><div><span class="id">${escapeHtml(finding.id ?? '—')}</span> <span class="pill ${escapeHtml(severity)}">${escapeHtml(severity)}</span> <span class="category">${escapeHtml(finding.category ?? 'General')}</span></div><div class="muted">${escapeHtml(finding.viewport ?? '')} ${finding.state ? `· ${escapeHtml(finding.state)}` : ''}</div></div>
    <h3>${escapeHtml(finding.property ?? 'UI finding')} <code>${escapeHtml(finding.selector ?? 'selector not recorded')}</code></h3>
    <div class="route">${escapeHtml(finding.route ?? '')}</div>
    <div class="measurements">${detailRows.map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`).join('')}</div>
    ${finding.impact ? `<p><strong>Impact:</strong> ${escapeHtml(finding.impact)}</p>` : ''}
    ${finding.recommendation ? `<p><strong>Recommendation:</strong> ${escapeHtml(finding.recommendation)}</p>` : ''}
    ${finding.evidence ? `<details><summary>Evidence</summary><pre>${escapeHtml(pretty(finding.evidence))}</pre></details>` : ''}
    ${screenshot ? `<p class="muted">Screenshot pair: <a href="#shot-${escapeHtml(screenshot.id)}">${escapeHtml(screenshot.id)}</a></p>` : ''}
  </article>`;
}

async function main() {
  const args = parseArgs();
  const inputPath = path.resolve(process.cwd(), args.input);
  const outputPath = path.resolve(process.cwd(), args.output);
  const inputDir = path.dirname(inputPath);
  const data = JSON.parse(await fs.readFile(inputPath, 'utf8'));

  let captures = Array.isArray(data.screenshots) ? data.screenshots.map(item => ({ ...item, _baseDir: inputDir })) : [];
  if (data.captureManifest) {
    const manifestPath = path.isAbsolute(data.captureManifest)
      ? data.captureManifest : path.resolve(inputDir, data.captureManifest);
    const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
    const manifestDir = path.dirname(manifestPath);
    const fromManifest = (manifest.captures ?? []).map(item => ({
      ...item,
      viewportLabel: item.viewport?.name ? `${item.viewport.name} ${item.viewport.width}×${item.viewport.height}` : `${item.viewport?.width ?? '?'}×${item.viewport?.height ?? '?'}`,
      _baseDir: manifestDir,
    }));
    const seen = new Set(captures.map(item => item.id));
    captures.push(...fromManifest.filter(item => !seen.has(item.id)));
  }

  const hydratedCaptures = await Promise.all(captures.map(async item => ({
    ...item,
    beforeData: await imageData(item.before, item._baseDir),
    afterData: await imageData(item.after, item._baseDir),
    beforeElementData: await imageData(item.beforeElement, item._baseDir),
    afterElementData: await imageData(item.afterElement, item._baseDir),
  })));
  const screenshotById = new Map(hydratedCaptures.map(item => [item.id, item]));
  const findings = Array.isArray(data.findings) ? data.findings : [];
  const counts = Object.fromEntries(['critical', 'high', 'medium', 'low', 'note'].map(level => [
    level, findings.filter(item => String(item.severity ?? 'note').toLowerCase() === level).length,
  ]));
  const overall = data.summary?.overall ?? data.summary?.assessment ?? 'See findings and verification notes.';

  const screenshotHtml = hydratedCaptures.length ? hydratedCaptures.map(item => {
    const image = (src, label) => {
      if (typeof src === 'string') return `<figure><figcaption>${escapeHtml(label)}</figcaption><a href="${src}" target="_blank" rel="noreferrer"><img src="${src}" alt="${escapeHtml(label)} screenshot for ${escapeHtml(item.id)}"></a></figure>`;
      if (src?.missing) return `<figure><figcaption>${escapeHtml(label)}</figcaption><div class="image-missing">Image unavailable<br><small>${escapeHtml(src.path)} (${escapeHtml(src.reason)})</small></div></figure>`;
      return `<figure><figcaption>${escapeHtml(label)}</figcaption><div class="image-missing">No screenshot captured</div></figure>`;
    };
    const findingIds = item.findingIds?.length ? `<div class="muted">Findings: ${item.findingIds.map(escapeHtml).join(', ')}</div>` : '';
    const elementPair = item.selector ? `<div class="element-evidence"><h4>Element-level evidence: <code>${escapeHtml(item.selector)}</code></h4><div class="shot-grid">${image(item.beforeElementData, 'Before · selected element')}${image(item.afterElementData, 'After · selected element')}</div>${item.elementCaptureError?.length ? `<p class="muted">Element screenshot note: ${escapeHtml(item.elementCaptureError.join(' · '))}</p>` : ''}</div>` : '';
    return `<article class="shot-pair" id="shot-${escapeHtml(item.id)}"><div class="shot-heading"><div><h3>${escapeHtml(item.id)}</h3><div class="muted">${escapeHtml(item.route ?? '')} · ${escapeHtml(item.viewportLabel ?? item.viewport?.name ?? '')} · ${escapeHtml(item.state ?? 'default')}</div></div><span class="pill ${item.afterType === 'proposed-preview' ? 'medium' : item.afterType === 'verified-after' ? 'success' : 'note'}">${escapeHtml(item.afterLabel ?? 'After')}</span></div><div class="shot-grid">${image(item.beforeData, item.beforeLabel ?? 'Before')}${image(item.afterData, item.afterLabel ?? 'After')}</div>${elementPair}${findingIds}${item.notes ? `<p>${escapeHtml(item.notes)}</p>` : ''}${item.pageErrors?.length || item.consoleErrors?.length ? `<details><summary>Browser errors</summary><pre>${escapeHtml([... (item.pageErrors ?? []), ...(item.consoleErrors ?? [])].join('\n'))}</pre></details>` : ''}</article>`;
  }).join('') : '<p class="muted">No Playwright screenshot pairs were attached to this report.</p>';

  const findingCards = findings.length
    ? findings.map(item => findingCard(item, screenshotById)).join('')
    : '<p class="muted">No findings recorded.</p>';
  const coverage = data.scope ?? data.coverage ?? {};
  const scopeRows = [
    ['Routes', pretty(coverage.routes)], ['Viewports', pretty(coverage.viewports)],
    ['States', pretty(coverage.states)], ['Tools', pretty(coverage.tools)],
    ['Coverage', pretty(coverage.coverage ?? coverage.description)], ['Limitations', pretty(coverage.limitations)],
  ];
  const tokenItems = data.sections?.tokens ?? data.tokenFindings ?? [];
  const responsiveItems = data.sections?.responsive ?? data.responsiveFindings ?? [];
  const accessItems = data.sections?.accessibility ?? data.accessibilityFindings ?? [];
  const fixOrder = data.sections?.fixOrder ?? data.fixOrder ?? [];
  const notVerified = data.sections?.notVerified ?? data.notVerified ?? [];

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(data.meta?.title ?? 'UI Design Audit Report')}</title>
<style>
:root{font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#18202b;background:#f4f6f8;font-synthesis:none;text-rendering:optimizeLegibility}*{box-sizing:border-box}body{margin:0}a{color:#1465a8}header{background:#111827;color:#f9fafb;padding:34px max(22px,calc((100vw - 1180px)/2)) 30px}header .eyebrow{color:#9ca3af;text-transform:uppercase;letter-spacing:.12em;font-size:11px;font-weight:700}h1{font-size:clamp(26px,4vw,38px);line-height:1.15;margin:10px 0}header p{max-width:850px;color:#cbd5e1;line-height:1.55}.meta{display:flex;gap:9px 20px;flex-wrap:wrap;color:#cbd5e1;font-size:13px}.wrap{max-width:1180px;margin:26px auto;padding:0 22px 64px}.section{margin:28px 0}.section h2{font-size:20px;margin:0 0 14px}.muted{color:#687384;font-size:13px;line-height:1.5}.summary{font-size:15px;line-height:1.6;background:white;border:1px solid #e1e6eb;border-radius:12px;padding:16px 18px;margin-bottom:18px}.stats{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}.stat{padding:15px;background:#fff;border:1px solid #e1e6eb;border-radius:12px}.stat strong{display:block;font-size:26px;font-variant-numeric:tabular-nums}.stat span{font-size:12px;color:#687384;text-transform:capitalize}.scope{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1px;background:#e1e6eb;border:1px solid #e1e6eb;border-radius:12px;overflow:hidden}.scope div{background:white;padding:12px 14px;min-width:0}.scope span{display:block;color:#687384;font-size:11px;text-transform:uppercase;letter-spacing:.07em;margin-bottom:5px}.scope strong{font-size:13px;overflow-wrap:anywhere}.shot-pair,.finding{background:white;border:1px solid #e1e6eb;border-radius:13px;padding:16px;margin:12px 0}.shot-heading,.finding-head{display:flex;justify-content:space-between;gap:14px;align-items:flex-start}.shot-heading h3{margin:0 0 4px;font-size:16px}.shot-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:12px}.shot-grid figure{margin:0;min-width:0}.element-evidence{border-top:1px solid #e6eaf0;margin-top:14px;padding-top:12px}.element-evidence h4{font-size:13px;margin:0 0 10px;color:#475467}.element-evidence code{font-weight:500;background:#f1f4f7;border-radius:5px;padding:3px 5px;overflow-wrap:anywhere}.shot-grid figcaption{font-size:12px;font-weight:700;color:#475467;margin-bottom:7px}.shot-grid img{display:block;width:100%;height:auto;max-height:720px;object-fit:contain;object-position:top;background:#eef1f4;border:1px solid #e1e6eb;border-radius:8px}.image-missing{min-height:130px;display:grid;place-content:center;text-align:center;padding:16px;background:#f4f6f8;border:1px dashed #c5cdd6;border-radius:8px;color:#687384;font-size:13px;overflow-wrap:anywhere}.image-missing small{max-width:300px}.filters{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px}.filters input,.filters select{border:1px solid #cbd3dc;background:white;border-radius:8px;padding:9px 11px;font:inherit;font-size:13px}.filters input{flex:1;min-width:220px}.finding h3{font-size:15px;margin:10px 0 3px;overflow-wrap:anywhere}.finding code{font-size:12px;font-weight:500;color:#526174;background:#f1f4f7;border-radius:5px;padding:3px 5px}.id{font:700 12px ui-monospace,monospace;color:#526174}.category,.route{font-size:12px;color:#687384}.pill{display:inline-block;border-radius:999px;padding:4px 8px;font-size:10px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;background:#edf0f3;color:#475467}.pill.critical{background:#fee4e2;color:#a11b13}.pill.high{background:#ffead5;color:#9a3412}.pill.medium{background:#fff4cc;color:#854d0e}.pill.low{background:#e3efff;color:#1d4e89}.pill.note{background:#edf0f3;color:#475467}.pill.success{background:#dcfce7;color:#166534}.measurements{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1px;background:#e6eaf0;border:1px solid #e6eaf0;border-radius:8px;overflow:hidden;margin:12px 0}.measurements div{padding:9px 10px;background:#fafbfc;min-width:0}.measurements span{display:block;color:#687384;font-size:11px;margin-bottom:3px}.measurements strong{font-size:12px;overflow-wrap:anywhere}.finding p{font-size:13px;line-height:1.55;margin:8px 0}.finding details,.shot-pair details{font-size:12px;color:#596579;margin-top:8px}.finding pre,.shot-pair pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f6f8;padding:10px;border-radius:7px}.info-panel{background:white;border:1px solid #e1e6eb;border-radius:12px;padding:14px 18px;margin:10px 0}.info-panel h3{font-size:15px;margin:0 0 7px}.info-panel ul{margin:0;padding-left:20px}.info-panel li{font-size:13px;line-height:1.55;margin:5px 0}.empty{color:#687384;font-size:13px}footer{border-top:1px solid #e1e6eb;padding-top:18px;color:#687384;font-size:12px;margin-top:36px}@media(max-width:700px){.stats{grid-template-columns:repeat(2,minmax(0,1fr))}.scope,.shot-grid,.measurements{grid-template-columns:1fr}.wrap{padding-left:14px;padding-right:14px}.shot-heading,.finding-head{display:block}.shot-heading .pill{margin-top:8px}}
</style></head><body>
<header><div class="eyebrow">Visual quality assurance · Playwright evidence</div><h1>${escapeHtml(data.meta?.title ?? 'UI Design Audit Report')}</h1><p>${escapeHtml(overall)}</p><div class="meta"><span>Project: ${escapeHtml(data.meta?.project ?? 'Not specified')}</span><span>Generated: ${escapeHtml(formatDate(data.meta?.generatedAt ?? new Date().toISOString()))}</span><span>Base URL: ${escapeHtml(data.meta?.baseURL ?? 'Not specified')}</span></div></header>
<main class="wrap">
<section class="section"><h2>Audit summary</h2><div class="summary">${escapeHtml(overall)}</div><div class="stats">${Object.entries(counts).map(([key,value]) => `<div class="stat"><strong>${value}</strong><span>${key}</span></div>`).join('')}</div></section>
<section class="section"><h2>Scope and coverage</h2><div class="scope">${scopeRows.map(([label,value]) => `<div><span>${label}</span><strong>${escapeHtml(value)}</strong></div>`).join('')}</div></section>
<section class="section"><h2>Before / After screenshots</h2><p class="muted">Before images show the inspected baseline. After images are labelled as either a proposed preview or a rendered, re-verified implementation. A CSS preview is not represented as a completed source-code fix.</p>${screenshotHtml}</section>
<section class="section"><h2>Element-level findings</h2><div class="filters"><input id="search" type="search" placeholder="Filter by selector, property, route, recommendation…"><select id="severity"><option value="all">All severities</option><option value="critical">Critical</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option><option value="note">Note</option></select></div><div id="findings">${findingCards}</div><p id="no-results" class="muted" hidden>No findings match these filters.</p></section>
<section class="section"><h2>Design-token and consistency findings</h2><div class="info-panel">${sectionList(tokenItems)}</div></section>
<section class="section"><h2>Responsive findings</h2><div class="info-panel">${sectionList(responsiveItems)}</div></section>
<section class="section"><h2>Accessibility and interaction findings</h2><div class="info-panel">${sectionList(accessItems)}</div></section>
<section class="section"><h2>Prioritized fix order</h2><div class="info-panel">${sectionList(fixOrder)}</div></section>
<section class="section"><h2>Not verified / limitations</h2><div class="info-panel">${sectionList(notVerified)}</div></section>
<footer>Generated locally by UI Design Audit. Screenshot assets are embedded in this HTML report for portability. Findings are limited to the routes, viewports, states, and evidence listed above.</footer>
</main>
<script>
const search=document.getElementById('search');const severity=document.getElementById('severity');const cards=[...document.querySelectorAll('.finding')];const empty=document.getElementById('no-results');function filter(){const q=search.value.trim().toLowerCase();const s=severity.value;let visible=0;for(const card of cards){const matchesText=card.dataset.search.includes(q);const matchesSeverity=s==='all'||card.dataset.severity===s;card.hidden=!(matchesText&&matchesSeverity);if(!card.hidden)visible++;}empty.hidden=visible!==0;}search.addEventListener('input',filter);severity.addEventListener('change',filter);
</script></body></html>`;

  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, html, 'utf8');
  const missing = hydratedCaptures.flatMap(item => [item.beforeData, item.afterData]).filter(item => item?.missing).length;
  console.log(`[ui-design-audit] Wrote ${outputPath}`);
  console.log(`[ui-design-audit] Findings: ${findings.length}; screenshot pairs: ${hydratedCaptures.length}; missing image(s): ${missing}`);
}

main().catch(error => {
  console.error(`[ui-design-audit] ${error.stack ?? error.message}`);
  process.exit(1);
});
