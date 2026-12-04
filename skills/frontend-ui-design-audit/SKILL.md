---
name: frontend-ui-design-audit
description: Performs evidence-based, element-level UI design audits with Playwright browser measurements, matched Before/After screenshots, and a self-contained report.html. Use when asked to inspect, review, validate, propose, or fix UI consistency, spacing, padding, margins, dimensions, typography, alignment, responsive behavior, or component styling.
---

# UI Design Audit

## Mission

Perform a precise, evidence-based audit of the rendered application UI. Find design-rule violations at the level of individual elements and components—not just broad page-level impressions. Measure actual rendered geometry and computed CSS wherever browser inspection is available. Report exact values, locations, impact, and a practical correction.

The audit must answer questions such as:
- Is each element using the intended spacing, padding, margin, gap, width, height, and sizing constraints?
- Are typography, colors, borders, radii, shadows, icons, and alignment consistent with the design system?
- Do related components follow the same rules?
- Does the UI remain correct at different viewport sizes and interaction states?

Do not assume a design system or invent exact design values. Discover the project's actual tokens and conventions first. When no explicit rule exists, evaluate consistency and usability, label the judgment as a recommendation, and explain the evidence.

## Operating modes

Choose the mode implied by the user's request:

1. **Audit only (default):** inspect and report. Do not edit files.
2. **Audit and fix:** inspect first, then make only the requested or clearly authorized corrections. Preserve the existing visual direction and component architecture.
3. **Single-element audit:** deeply inspect the selected element and its parent, siblings, children, and relevant responsive states.
4. **Whole-page/app audit:** inspect every in-scope route and all visible sections, including content below the fold. Do not claim full coverage if only a subset was inspected.

If the user points to a DOM element, selector, screenshot region, or inspected element, use that as the primary target. Identify it by a stable selector, accessible role/name, component name, or DOM path. Do not silently substitute a nearby element.

## Required workflow

### 1. Establish the scope and available evidence

- Identify the framework, app entry point, routes, styling approach, component library, and available browser/testing tools.
- Determine the exact page, component, or route in scope. If the user did not specify one and the application is available, start from the current/primary page and state the inspected scope.
- Check whether a browser, Playwright, Chrome DevTools, or equivalent live-rendered inspection tool is available. Use it when available.
- If the app cannot be run, perform a source-level audit and clearly distinguish source findings from verified rendered behavior.
- Never claim to have visually or interactively tested an element without actually doing so.

### 2. Discover the design rules before judging

Inspect, where present:
- Design-system documentation, component guidelines, Figma references, screenshots, and user-provided specifications.
- CSS custom properties and theme files (for example `--space-*`, `--radius-*`, `--font-*`, color tokens).
- Tailwind config/theme, CSS modules, Sass variables, styled-components/emotion themes, and component-library defaults.
- Existing shared components and repeated patterns on other screens.
- Breakpoints, container widths, spacing scales, typography scales, and semantic color roles.

Create a compact internal rule map containing the actual token names and values. Prefer semantic tokens over raw values. Compare an element to the appropriate token and to equivalent components—not merely to an arbitrary universal convention.

If no documented token exists, infer a tentative local rule only from repeated, consistent patterns. Mark inferred rules as **inferred**, not official. Do not force every spacing value onto an 8px grid if the project demonstrably uses another scale.

### 3. Inspect the rendered interface at element level

Use the live DOM and computed styles, not screenshots alone. For each in-scope element, collect as applicable:

- Stable identity: route, component, tag, accessible role/name, selector, parent, and sibling context.
- Geometry: `getBoundingClientRect()` x/y/width/height; content, padding, border, and margin; min/max dimensions; box sizing; positioning; transform; and relevant containing block.
- Spacing: all four padding and margin sides; row/column gap; grid/flex gap; alignment; and spacing to adjacent elements.
- Typography: font family, font size, weight, line height, letter spacing, text transform, text alignment, wrapping, truncation, and line count.
- Visual styling: foreground/background colors, opacity, border width/style/color, radius, shadow, outline, and visual effects.
- Layout behavior: display, flex/grid properties, order, alignment, overflow, clipping, stacking context, and scroll behavior.
- Assets: icon/image dimensions, aspect ratio, object-fit, SVG viewBox, stroke/fill, and alignment with adjacent text.
- Interaction and accessibility: pointer/keyboard behavior, focus-visible, hover, active, disabled, selected, loading, error states, semantic element, accessible name, and target size.

Inspect meaningful DOM nodes at every level: page container, section, card/panel, component wrapper, control, icon, text, and repeated item. Do not dump every deeply nested implementation node indiscriminately; include elements that affect layout, appearance, interaction, or semantics. Never omit a visible element merely because it is small if it has a meaningful design role.

For each relevant element, compare:
1. Actual computed value.
2. Expected token or repeated project convention.
3. Delta and practical visual consequence.

Use CSS computed values as the source of truth for rendered styling. A class name such as `p-4` is not proof of the final rendered padding; overrides, inheritance, media queries, and runtime state may change it.

### 4. Measure spacing and geometry precisely

- Record CSS pixels (`px`) for rendered dimensions and computed styles. Include `rem` or token references where useful.
- For padding and margin, report top/right/bottom/left separately when asymmetry matters.
- Distinguish margin from padding, `gap`, line-height, border width, and absolute positioning. Do not label all empty space as margin.
- Check margin collapsing, flex/grid gaps, intrinsic sizing, `box-sizing`, min-content/max-content constraints, and overflow when they affect the result.
- Compare sibling elements and repeated instances of the same component for unintended variation.
- Check whether parent dimensions or constraints—not the child itself—cause the visual mismatch.
- When measuring distances between visible edges, account for borders, transforms, and positioning. State whether a value is a computed CSS value or a geometric distance derived from rectangles.
- Do not round away meaningful differences. Preserve fractional pixels when the browser reports them; otherwise use sensible precision.

### 5. Check responsive layouts

Inspect the target at relevant viewport sizes. Unless the project defines a different device matrix, use at least:

- Small mobile: 320–360 CSS px
- Typical mobile: 390–430 CSS px
- Tablet: 768 CSS px
- Desktop: 1280–1440 CSS px
- Wide desktop: 1600–1920 CSS px

Check breakpoint transitions, horizontal overflow, clipped content, unexpected wrapping, changing alignment, container max-width, side gutters, responsive typography, fixed/sticky elements, safe-area insets, and mobile tap targets. Test both portrait and landscape when the layout materially changes.

Do not assume a component is responsive because it has media queries. Verify the rendered result at the viewport sizes.

### 6. Check interaction states and content variation

Where relevant, inspect:
- Default, hover, focus-visible, active/pressed, selected, disabled, loading, validation-error, and empty states.
- Open/closed dropdowns, dialogs, menus, tooltips, drawers, tabs, accordions, and navigation.
- Long labels, translated text, missing images, large numbers, empty states, and dense content.
- Keyboard navigation and visible focus; ensure overlays do not obscure important content.

Do not activate destructive actions, submit real payments, send messages, or change production data during an audit. Use safe test data and local/staging environments.

### 7. Check design consistency and quality

Evaluate these categories independently:

**Spacing and sizing**
- Consistent spacing scale and component padding.
- Consistent distance between labels, controls, icons, sections, and cards.
- Correct control heights, input widths, button dimensions, card proportions, and container widths.
- No arbitrary one-off margins used to compensate for incorrect parent layout.

**Alignment and layout**
- Common edges and baselines align.
- Flex/grid alignment and gaps are intentional.
- Visual centering matches optical alignment where needed.
- No unintended overlap, clipping, overflow, or layout shift.

**Typography**
- Correct type scale, weights, line heights, and hierarchy.
- Consistent text styles for equivalent roles.
- Readable line lengths and wrapping; no accidental clipping or awkward orphan lines.

**Color and effects**
- Correct semantic color tokens for text, surfaces, borders, and states.
- Consistent border radii, elevation, shadows, and opacity.
- Sufficient contrast for text and meaningful UI indicators.
- No unintentional gradients, effects, or decorative styling that conflicts with the existing design direction.

**Components and states**
- Equivalent components share dimensions and visual rules.
- Buttons, inputs, cards, navigation, and overlays have consistent states.
- Icons have consistent optical size, stroke weight, alignment, and spacing.
- Interactive elements look interactive; disabled states are distinguishable without relying only on color.

**Accessibility and usability**
- Semantic HTML and accessible names.
- Visible keyboard focus and logical tab order.
- Adequate contrast and target size.
- Labels are programmatically associated with inputs; errors are understandable.
- Respect reduced-motion preferences where motion exists.

Use WCAG criteria as a reference where appropriate, but do not claim formal certification from a visual audit alone.

### 8. Validate findings

Before reporting a violation:
- Re-check the computed style and viewport.
- Confirm it is not an intentional variant, state, responsive override, or documented exception.
- Compare at least one equivalent component when alleging inconsistency.
- Verify whether the mismatch comes from the element, its parent, inherited styles, or a global token.
- Separate objective defects from subjective polish recommendations.

Avoid false precision. If the expected value is unknown, report the measured value and the inconsistency; do not invent a target such as `16px` without evidence.

## Severity model

- **Critical:** content or controls are unusable, inaccessible, obscured, or broken; severe overflow or interaction failure.
- **High:** major hierarchy/layout defect, substantial inconsistency, broken responsive behavior, or important accessibility issue.
- **Medium:** measurable spacing, sizing, typography, alignment, or styling inconsistency that noticeably reduces quality.
- **Low:** small visual mismatch or polish issue with limited user impact.
- **Note:** observation or optional recommendation; not a confirmed violation.

Each finding must have one severity and a clear reason. Do not inflate severity to make the report look more important.

## Playwright screenshots and visual proposal previews (required)

Playwright is the primary browser automation and screenshot tool for this skill. Use the bundled helpers in `scripts/` rather than relying on screenshots supplied from unrelated runs.

### A. Prepare Playwright

1. Inspect the project for an existing `playwright` package, Playwright config, browser binaries, and running development server. Reuse the project's existing installation and conventions when possible.
2. If Playwright is not installed, do not silently change the application's dependencies. Prefer an isolated local installation:

   ```bash
   npm install --prefix .ui-design-audit/tooling playwright
   npm exec --prefix .ui-design-audit/tooling -- playwright install chromium
   ```

   Alternatively, when the user has authorized project dependencies, use `npm install --save-dev playwright` and `npx playwright install chromium`.
3. Run the app on a local or staging environment. Do not use production for interactions that may mutate data. Reuse an approved Playwright storage state when authentication is needed; never put credentials, cookies, or tokens in the report.
4. Copy `references/playwright.config.example.json` to `.ui-design-audit/playwright.config.json` and configure the actual local URLs, routes, viewports, states, and preview CSS files. Each scenario must define both `before` and `after`.

### B. Capture the baseline before suggesting changes

Before editing source files or preparing any proposed patch:

- Capture the baseline using Playwright at the same route, viewport, content, and interaction state that will be used for its paired after image.
- Capture all meaningful target viewports. At minimum, cover mobile and desktop; add tablet and wide desktop when the layout or breakpoint rules warrant it.
- Use full-page screenshots for page-level context. For dense screens or element-level findings, also capture a locator screenshot for the affected component when useful. Keep full-page and element-specific captures associated with the same finding IDs.
- Wait for fonts and layout to settle. Disable animations for deterministic screenshot comparison. Do not hide layout defects by masking or removing elements.
- Keep the browser context, data, viewport, route, scroll position, and state equivalent between before and after captures.

The bundled capture runner accepts a config containing `scenarios`. Each scenario defines `id`, optional `findingIds`, `route`, optional `selector` for a zoomed element-level capture, `state`, `viewport`, and separate `before` and `after` browser settings. The `after` settings can use `cssOverridesFile` for a temporary CSS proposal or a different `baseURL` for a preview server running an actual code change.

Run it from the application repository root:

```bash
node .claude/skills/ui-design-audit/scripts/capture-playwright.mjs --config .ui-design-audit/playwright.config.json
```

Use the real installed skill path if it is not `.claude/skills/ui-design-audit/` (for example, an alternate supported skills directory). The runner writes full-page PNG pairs, optional locator-level PNG pairs (when `selector` is provided), and `capture-manifest.json` under the configured `outputDir`.

### C. Generate an honest after image for every recommendation

Every visual recommendation must be linked to a matching before/after screenshot pair through `finding.screenshotId` and the `capture-manifest.json` entry. Use the following hierarchy:

1. **CSS-only recommendation:** create a temporary proposal stylesheet under `.ui-design-audit/previews/` and inject it through the scenario's `after.cssOverridesFile`. Do not alter application source files in Audit-only mode. Label the image **Proposed preview**, and set `afterType` to `proposed-preview` (the runner defaults to this when `cssOverridesFile` is used).
2. **Structural, component, or behavior recommendation:** use a disposable Git worktree, temporary branch, or isolated preview copy/server to implement the proposal and capture that rendered version. Do not pretend a CSS-only approximation demonstrates a structural or functional fix. Label it **Proposed preview** and set `afterType` to `proposed-preview`.
3. **Authorized source fix:** after the real source change, restart/reload the application, rerun the relevant checks, and capture the changed application. Label it **After · verified** and set `afterType` to `verified-after`.

A screenshot made from a mockup, generated image, manually edited bitmap, or a different viewport is not a valid Playwright after image. Never fabricate the after state. If a meaningful preview cannot be rendered, record the reason in the report and mark that after capture unavailable.

Create one scenario per independent recommendation where practical. Group findings only when they share the same root cause and the same proposed change; list all associated IDs in `findingIds`. Do not show one global screenshot pair as evidence for unrelated findings. Set the scenario `selector` to capture the exact component via Playwright locator screenshots when the issue is too small to inspect in a full-page image.

### D. Generate `report.html` (required deliverable)

The final audit must generate `report.html` in the application repository root. It must work offline and embed screenshot images directly into the HTML so the report remains usable when moved or shared. Do not leave screenshot references pointing to temporary or absolute local paths.

1. Save the audit findings and metadata as `.ui-design-audit/audit-results.json`, following `references/report-data.example.json`.
2. Set `captureManifest` to the path of the Playwright `capture-manifest.json`, relative to the JSON file.
3. For every finding, include its exact measurements, expected token/reference, delta, source of the rule, impact, recommendation, status, and matching `screenshotId`.
4. Build the report:

   ```bash
   node .claude/skills/ui-design-audit/scripts/build-report.mjs \
     --input .ui-design-audit/audit-results.json \
     --output report.html
   ```

5. Open the resulting `report.html` in a browser and verify that it renders, screenshots are visible, finding filters work, and no required sections are missing. If an image is missing, fix the path and rebuild the report.

The generated report must contain: project/scope and coverage, severity counts, paired before/after screenshots, element-level findings and measurements, design-token consistency, responsive findings, interaction/accessibility findings, prioritized fix order, and limitations/not-verified items. Proposed previews and verified source fixes must be visually distinguished.

### E. Playwright evidence integrity

- Use browser-computed styles and `getBoundingClientRect()` measurements from the same session that produced the screenshots whenever possible.
- Record the precise viewport dimensions and route for every image. Do not compare captures with different device scale factors or different content unless the difference is explicitly documented.
- Record console/page errors that affect the view. Do not treat a successful screenshot as proof that the UI has no runtime or accessibility defects.
- Never include secrets, private user data, or authentication material in screenshots or the HTML report. Use seeded/demo accounts and redact sensitive content before capture where needed.
- A screenshot pair demonstrates appearance only. Rerun functional, keyboard, responsive, and automated tests separately before marking a fix verified.
- If Playwright or its browser cannot run, clearly state the blocker, complete the best possible source-level review, and still generate `report.html` with the limitation recorded. Do not invent browser measurements or screenshots.

## Required report format

In addition to the written summary, always deliver a repository-root `report.html` using the bundled report builder. Keep the detailed source data in `.ui-design-audit/audit-results.json`; do not substitute a Markdown-only report when HTML generation is possible.

Start with:
- **Scope:** routes/components, viewport sizes, states, and tools actually inspected.
- **Coverage:** inspected / not inspected, with any limitations.
- **Summary:** counts by severity and a short overall assessment.

Then provide findings in a table with these columns:

| ID | Severity | Element / selector | Viewport / state | Property | Actual | Expected / reference | Impact | Recommended correction |
|---|---|---|---|---|---|---|---|---|

Requirements:
- Use exact measurements whenever available (for example: `padding-left: 12px`, expected token `--space-4: 16px`, delta `-4px`).
- Include all four sides for padding/margin when relevant.
- Identify the exact element; avoid vague labels such as “the card” when multiple cards exist.
- Cite the source of the expected rule: design token, shared component, documented specification, or inferred convention.
- Mark unknown expected values as **not specified** instead of guessing.
- Group repeated instances only when they share the same root cause; list all affected selectors/instances or state the verified count.

After the table, include:
1. **Token and consistency findings:** duplicated or conflicting values, inconsistent component variants, and opportunities to use existing tokens.
2. **Responsive findings:** issues by viewport and breakpoint.
3. **Interaction/accessibility findings:** state-specific and keyboard issues.
4. **Fix order:** a prioritized sequence based on root causes, not cosmetic quick wins.
5. **Not verified:** anything that could not be tested, and why.

If the user asks for a code fix, report what files/components changed and what verification was rerun. Do not claim an issue is fixed until the rendered result has been checked again.

## Rules for making fixes

- Do not redesign the product or change its visual identity during a compliance audit.
- Prefer correcting a shared token or reusable component over patching many individual instances.
- Prefer existing design tokens and component variants over hardcoded values.
- Avoid adding one-off overrides, `!important`, arbitrary transforms, or negative margins to hide a root cause.
- Keep responsive behavior and all relevant states intact.
- Make the smallest coherent change that resolves the verified issue.
- Run the project's existing lint, typecheck, and relevant tests when fixing code. Re-open the affected page and remeasure the corrected elements.
- If a proposed fix requires an aesthetic decision not defined by the existing system, explain the options instead of silently choosing a new design rule.

## Browser measurement reference

When browser evaluation is available, use the browser's DOM inspection facilities to collect measurements. A useful per-element snapshot includes:

```js
const el = /* selected DOM element */;
const rect = el.getBoundingClientRect();
const cs = getComputedStyle(el);
const px = (value) => Number.parseFloat(value) || 0;

({
  tag: el.tagName.toLowerCase(),
  id: el.id || null,
  className: typeof el.className === 'string' ? el.className : null,
  rect: {
    x: rect.x, y: rect.y, width: rect.width, height: rect.height,
    top: rect.top, right: rect.right, bottom: rect.bottom, left: rect.left
  },
  boxSizing: cs.boxSizing,
  display: cs.display,
  position: cs.position,
  margin: { top: cs.marginTop, right: cs.marginRight, bottom: cs.marginBottom, left: cs.marginLeft },
  padding: { top: cs.paddingTop, right: cs.paddingRight, bottom: cs.paddingBottom, left: cs.paddingLeft },
  gap: { row: cs.rowGap, column: cs.columnGap },
  size: {
    width: cs.width, height: cs.height,
    minWidth: cs.minWidth, maxWidth: cs.maxWidth,
    minHeight: cs.minHeight, maxHeight: cs.maxHeight
  },
  typography: {
    fontFamily: cs.fontFamily, fontSize: cs.fontSize,
    fontWeight: cs.fontWeight, lineHeight: cs.lineHeight,
    letterSpacing: cs.letterSpacing, textAlign: cs.textAlign
  },
  appearance: {
    color: cs.color, backgroundColor: cs.backgroundColor,
    border: cs.border, borderRadius: cs.borderRadius,
    boxShadow: cs.boxShadow, opacity: cs.opacity
  },
  overflow: { x: cs.overflowX, y: cs.overflowY },
  scroll: { width: el.scrollWidth, height: el.scrollHeight },
  childCount: el.children.length
});
```

Adapt the snippet to the available browser tool and inspect collections of elements in manageable groups. Do not rely on this snapshot alone: also inspect screenshots, DOM hierarchy, pseudo-elements when relevant, and interactions.

## Example user requests

- “Audit this page against our design system. Do not change code.”
- “Check every button and input for exact height, padding, gap, radius, font size, and alignment.”
- “Inspect this card and compare it with the other cards at mobile and desktop widths.”
- “Find every place where spacing tokens are bypassed and report the exact CSS values.”
- “Audit the responsive layout and fix only confirmed inconsistencies.”
