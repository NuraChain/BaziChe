---
name: frontend-design
description: Use when laying out or spacing anything in frontend/src, a page, a component, a sheet or a row: the 4px grid, which spacing step each job takes for gap, padding and margin, control heights and touch targets, radii and how they nest, the type sizes, and the checks a layout passes before it is done.
---

# The design rules: space, size, radius, type

`frontend-ui` says how a look is written (Tailwind classes in the component). This skill says which
values to write. Every rule here is what the building blocks in `frontend/src/shared/ui/` already do,
so a new piece that follows it sits beside them without looking different. When a block in
`shared/ui/` does the job (`Button`, `Panel`, `Field`, `PageHeader`, `SectionHeading`, `EmptyState`,
`ConfirmSheet`), use it: its spacing is already right.

## The grid

- Tailwind's spacing unit is `0.25rem`, 4px. Every space, padding, margin and size is a step of it.
- The steps in use, smallest to largest: `0.5` (2px), `1` (4), `1.5` (6), `2` (8), `2.5` (10),
  `3` (12), `4` (16), `5` (20), `6` (24), `8` (32), `10` (40), `12` (48), `16` (64).
- The half steps `0.5`, `1.5` and `2.5` are for the inside of small things: a chip, a badge, the gap
  between an icon and its label. Between blocks, use whole steps.
- Don't use steps outside that list (`3.5`, `5.5`, `7`, `9`, `11` as spacing) or an arbitrary length
  (`p-[13px]`, `mt-[0.6rem]`). The one exception is a screen drawn by the designer and rebuilt from
  their art, like `features/account/pages/onboarding.page.ts`: there a value measured off the drawing
  is fine, with a comment saying what it was measured from.

## Spacing by job

The space inside a group is always smaller than the space around it. That is what makes the
grouping readable without any lines.

| Job | Step | Where the code does it |
|---|---|---|
| Icon and label inside a control | `gap-1.5` (sm), `gap-2` (md), `gap-2.5` (lg) | `BUTTON_SIZE` in `shared/ui/variants.ts` |
| Items in one line: meta, chips, small actions | `gap-1` to `gap-2` | `SectionHeading` actions use `gap-1` |
| Label, input, hint and error of one field | `gap-1.5` | `shared/ui/field.component.ts` |
| Rows of a list, cards in a grid | `gap-2` or `gap-3` | the two most used gaps in the app |
| Blocks inside a panel | `gap-3` (dense) or `gap-4` | `PANEL_STACK` (`stack: 'sm' \| 'md'`) |
| Title and lead text | `mt-1.5` or `mt-2` | `EmptyState`, `SheetHeader` |
| Heading and the section under it | `mb-3` | `SectionHeading` |
| Header and the page under it, sections of a page | `gap-6` / `pb-6` | `PageHeader` |
| Blocks of a sheet or a dialog | `gap-5` inside `p-5` | `ConfirmSheet` |

## Padding

- **A surface: use `Panel` and pick its `pad`, don't write `p-*` on it.** `pad: 'sm'` is `p-3`
  (dense rows, small tiles), `'md'` is `p-4` (the default), `'lg'` is `p-6` (a hero, a feature
  block). See `PANEL_PAD`.
- A panel's padding is never smaller than the gap between its children: a `p-3` panel takes
  `gap-3` or less inside it, never `gap-4`.
- **Controls:** horizontal padding comes with the height. `h-8` takes `px-3`, `h-10` takes `px-4`,
  `h-12` takes `px-6`. A chip or tag takes `px-2.5` (`COPY_CHIP`), a badge `px-1` or `px-1.5`
  (`BADGE_SIZE`). An input is `h-12 px-3` (`shared/ui/input.component.ts`).
- **A page doesn't pad itself.** `Page` (`shared/ui/page.component.ts`) sets `--page-pad` to `1rem`,
  `1.5rem` from `sm` and `2rem` from `lg`, and pads the column with it (plus `pb-8`). Inside a page,
  don't add an outer `px-*`. To let a rail run to the screen's edge use `bleed` (pulls out by the
  page padding) with `bleed-pad` (pads it back in), from `shared/styles/base.css`.
- **A full screen outside the shell** (onboarding, sign-in) handles the notch and the home bar
  itself: `safe-t` / `safe-b`, or `pt-[calc(env(safe-area-inset-top,0px)+0.75rem)]` when it needs
  room on top of the inset.
- Empty and error states: `px-6 py-10`, centred (`EmptyState`).

## Margin

- **Space between siblings is the parent's `gap`**, not margins on the children. A `flex flex-col
  gap-*` (or `grid gap-*`) is the default for any stack.
- A margin is for one child that sits apart from the rhythm: the lead under a title (`mt-1.5`), the
  action under an empty state (`mt-5`). Put it on top (`mt-*`) of the later element. Don't give one
  sibling `mb-*` and the next `mt-*`: two margins on one gap can't be read from either element.
- Sideways, only logical sides: `ms-*` / `me-*`, `ps-*` / `pe-*`, `start-*` / `end-*`. `ml` / `mr`
  / `pl` / `pr` break in right-to-left (`fa`, `ar`); keep them for what is physically on one side.
- `m-0` is a reset for the browser's own margins on `p`, `fieldset`, `h1`-`h6` and `figure`. Write
  it whenever such an element sits in a `gap` stack.
- A negative margin is used for two things only: pulling a link's hit area back so its text lines
  up with the edge (`-me-2` in `SectionHeading`), and `bleed`.

## Sizes and touch

- Control heights: `h-8` (`xs`, `sm`), `h-10` (`md`), `h-12` (`lg`), the `ButtonSize` in
  `shared/ui/variants.ts`. Icon buttons are square at the same heights (`ICON_BUTTON_SIZE`).
- Under a finger (`coarse:`) anything that can be pressed reaches at least 44px (`h-11`): either it
  grows (`coarse:h-11`) or, when the row must keep its height, an invisible `before:` widens its
  reach (`coarse:before:absolute coarse:before:-inset-y-3`, see `ROW_LINK` and `COPY_CHIP`).
- A tappable row is `min-h-11`. A row with an avatar or an icon and two lines is
  `flex min-h-14 items-center gap-3 px-3 py-2` (`app/shell/sidebar.component.ts`,
  `features/account/components/connect-dialog.component.ts`).
- Avatars come from `AVATAR_SIZE` (`h-6` to `h-24`), badges from `BADGE_SIZE`; don't size them by
  hand.
- Width caps: a form or prose is `Page` with `width: 'narrow'` (`max-w-[44rem]`); a paragraph is
  capped at `max-w-[40rem]` (`PageHeader` lead) or `max-w-[34ch]` when centred (`EmptyState`).
- Inside a fixed-ratio piece (the onboarding column, a game table) size in container units
  (`@container` on the box, `size-[47.5cqw]` inside) so the parts keep their proportions on any phone.

## Radii

| Radius | Value | For |
|---|---|---|
| `rounded-control` | 8px | buttons, icon buttons, inputs, chips, segmented controls |
| `rounded-tile` | 10px | a tile or row inside a panel, popovers |
| `rounded-panel` | 14px | `Panel`, cards |
| `rounded-hero` | 16px | a hero surface |
| `rounded-sheet` | 18px | the top corners of a sheet, a modal |
| `rounded-full` | | avatars, dots, pills, round icon buttons |

- **Nested corners:** an inner radius is the outer radius minus the padding between them, so the
  two curves run parallel. `Segmented` is the model: a `rounded-control` (8px) track with `p-0.5`
  (2px) holds segments of `rounded-[0.375rem]` (6px).
- An arbitrary radius is only for a shape that none of these name, or one measured from art.

## Type

- Sizes are the `text-ui-*` scale in `shared/styles/tokens.css`. Body text is `text-ui-base` (14px),
  secondary `text-ui-sm`, captions and hints `text-ui-xs`. `text-ui-2xs` is for badges only.
- Anything you can type in is `text-ui-input` (16px): smaller and iOS zooms the page on focus.
- Headings carry the `title` utility: `text-ui-3xl` for a page (`PageHeader`), `text-ui-xl` for a
  sheet or dialog (`SheetHeader`, `ConfirmSheet`), `text-ui-lg font-semibold` for a section
  (`SectionHeading`). Labels carry `label` or `font-semibold`.
- Numbers that change in place (scores, balances, timers) carry `tally`, so they keep their width
  and read left to right in every language.

## Alignment

- One row lines up on one axis: `items-center` for controls, `items-baseline` for text of different
  sizes (a label with a hint beside it).
- Text and the edges of controls line up on the same left edge (the start edge in right-to-left).
  When a control has inner padding, its text, not its box, lines up with the text above it.
- Something that can grow (a name, a title) gets `min-w-0` and `truncate`, or `flex-wrap` on its
  row, so it never pushes a control off the screen.

## Before it is done

1. Every spacing class is on the grid and its step fits the job in the table above.
2. Siblings are spaced by the parent's `gap`; no `mb` meets an `mt`.
3. Nothing pressable is under 44px with `coarse:`.
4. Look at it with the dev server: 390px wide and desktop, dark and light, `fa` (right-to-left),
   and a long name in every text slot.
5. `npm run check --workspace frontend`, then `npx vitest run` in `frontend/`.
