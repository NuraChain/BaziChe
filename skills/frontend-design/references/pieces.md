# The pieces in `frontend/src/shared/ui/`

Every piece, what it is for, and the keys it takes for its look and size. Defaults are in brackets.
A look is always a key; there is no class to hand in for it (a page that is composed may not write
`class:` at all, `frontend-ui`). When a piece lacks a look you need, add the key in `shared/ui`.

Two families live here. The **app pieces** draw in the app's tokens (`tokens.css`, dark and light) and
are what every page in the shell uses. The **screen pieces** draw in the same tokens, larger and in
their own look, and only work inside `Screen`, the full screens outside the shell (the onboarding).
Don't put a screen piece in an app page, or an app piece on a `Screen`: the two looks don't match.

## App pieces

### Page and layout

| Piece | For | Keys |
|---|---|---|
| `Page` | The column every routed page sits in; pads itself with `--page-pad` | `width: 'full' \| 'narrow'` [full; narrow is `max-w-[44rem]`, for a form or prose], `padded`, `fill`, `onRefresh` (pull to refresh), `label` |
| `PageHeader` | The page's `h1` and its lead, actions at the end | `title`, `lead`, `eyebrow`, `actions`, `flush` |
| `SectionHeading` | A section's heading with a "more" link or small actions | `title`, `more` + `to`, `actions`, `id` |
| `Panel` | The bordered surface every card, notice and settings block is made of | `tone: 'field' \| 'sunk' \| 'accent' \| 'live' \| 'danger' \| 'dashed'` [field], `pad: 'none' \| 'sm' \| 'md' \| 'lg'` [md: `p-4`], `stack: 'none' \| 'sm' \| 'md'` [none; sm `gap-3`, md `gap-4`], `glow` (accent and live only), `section`, `to` or `onClick` (the whole panel presses) |
| `Rail` | A row that scrolls sideways (cards, chips) | `bleed` (runs to the screen's edge), `label` |
| `Skeleton` | A placeholder while a list loads | `lines`, `avatar` |

### Actions

| Piece | For | Keys |
|---|---|---|
| `Button` | Anything pressed that has words | `variant` [outline] and `size` [md] (see `SKILL.md`, Buttons), `leading` or `icon` (an icon before the words), `block` (full width), `loading`, `pressed`, `disabled`, `submit`, `to` / `href` (a link drawn as a button), `label` |
| `IconButton` | An action that is only an icon (close, more, settings) | `icon`, `label` (required, it is what a screen reader hears and the tooltip says), `variant` [ghost], `size` [md], `count` (a badge on it), `tone: 'accent' \| 'danger'` [danger, the badge's colour], `current`, `pressed`, `expanded`, `tip`, `tipSide`, `flip` (mirrors in right-to-left) |
| `Chip` | A filter or a small choice that toggles | `selected` (accent), `tone` (a soft colour when not selected), `icon`, `onClick` (only then it is pressable and grows to 44px under a finger) |
| `FilterBar` | A row of chips choosing one filter | `items`, `value`, `label`, `onChange` |
| `Segmented` | Two to four views of the same thing, side by side | `items`, `value`, `label`, `block` |
| `Tabs` | The sections of a page, with an underline; or, `look: 'box'`, side by side in a sunken well | `items` (each may carry an `icon`, shown alone in the box look), `value`, `label`, `look: 'line' | 'box'` [line] |
| `TabCount` | The count beside a tab's name | `count` |
| `LoadMore` | The button under a list that fetches the next page | `label`, `loading`, `icon` |
| `Pagination` | Numbered pages, or a "more" button | `total`, `size`, `page`, `mode`, `label`, `moreLabel` |

Segmented or Tabs: `Segmented` switches how one list is shown or filtered and sits in the content;
`Tabs` switches between sections of a page and sits under its header.

### Forms

| Piece | For | Keys |
|---|---|---|
| `Field` | A label, its control, a hint and an error, `gap-1.5` apart | `id`, `label`, `hint`, `error`, `optional`; the control is its child |
| `Input` | One line of text (`h-12 px-3`, `text-ui-input`) | `leading` (an icon), `clearable`, `invalid`, `type`, `inputmode`, `autocomplete`, `enterkeyhint`, `maxlength`, `onEnter` |
| `SearchInput` | A search box with its icon and clear button | `placeholder`, `label`, `onEnter` |
| `TextArea` | Text that grows as it is written (a message); Enter sends, Shift+Enter breaks the line | `maxlength`, `invalid`, `onEnter` |
| `Select` | One of a fixed list | `options`, `label`, `hint`, `hideLabel`, `icon` |
| `Switch` | On or off, applied at once | `checked`, `label`, `description` |
| `Slider` | A number on a range | `min`, `max`, `step`, `unit`, `ticks`, `valueText` |
| `ThemePicker` | Dark, light or the system's | `compact`, `block` |
| `LanguageSwitch` | The interface language | `iconOnly` |

A switch acts at once; a choice that waits for Save is a `Segmented`, a `Select` or radio rows.

### Showing things

| Piece | For | Keys |
|---|---|---|
| `Avatar` | A person's picture or initial, with presence | `size: 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl' \| '2xl'` [md] (24, 32, 40, 52, 72, 96px), `presence` (the dot), `ring`, `ringOn: 'field' \| 'void'` (the surface it sits on) |
| `AvatarGroup` | A few faces overlapping, "+N" for the rest | `people`, `total`, `max`, `size` |
| `Badge` | A count, a dot or a short word | `count` or `text` or `dot`, `tone` [accent], `variant: 'solid' \| 'soft' \| 'outline'` [solid], `size: 'sm' \| 'md'` [md], `anchor` (sits on a corner of its parent), `max`, `showZero`, `tip` |
| `Tooltip` | A short name for something only shown as an icon | `label`, `side`, `delay` |
| `When` | A time, said relative ("3 min ago") and kept fresh | `at`, `said` |
| `Spinner` | Something is on its way and there is no shape to show yet | `size`, `label` |
| `EmptyState` | A list with nothing in it, and the way to fill it | `icon`, `title`, `lead`, `action` + `to` or `onAction`, `tone: 'accent' \| 'live'`, `wayBack`, `heading` |
| `ErrorState` | A part of a page that failed to load, with Try again | `title`, `lead`, `error`, `compact`, `onRetry` |
| `PageFailed` | A whole page that threw, drawn by the shell | (the shell's, not a page's) |
| `BrandLogo`, `BrandMark` | The logo | `size: 'sm' \| 'md' \| 'lg'` |

Loading: a list or a card whose shape is known gets `Skeleton`; a button that is working gets its own
`loading`; `Spinner` is for the rest.

### Overlays

Opened with `useOverlay().open(Component, props, { kind })` from `shared/stores/overlay.store.ts`;
`OverlayHost` draws them.

| Kind | Shape | For |
|---|---|---|
| `auto` [default] | A sheet on a phone, a modal elsewhere | Almost everything: a form, a picker, details |
| `sheet` | Up from the bottom, its top corners `rounded-sheet`, at most 88% of the screen tall | Something that belongs to the thumb on any screen |
| `modal` | Centred | A question that must be answered |
| `popover` | Beside what opened it | A menu, a small picker |
| `full` | The whole screen | A viewer (pictures, a call) |

| Piece | For | Keys |
|---|---|---|
| `SheetHeader` | The title, lead and close button at the top of a sheet | `title`, `lead`, `onClose` |
| `ConfirmSheet` | "Are you sure?" before something that cannot be undone | `title`, `lead`, `confirm`, `cancel`, `destructive` (the confirm button turns red) |

## Screen pieces (inside `Screen` only)

| Piece | For | Keys |
|---|---|---|
| `Screen` | The whole screen: the theme, a corner for a control, one centred column | `title` (the hidden `h1`), `corner` |
| `Card` | A card on the field surface: one centred column, its pieces `gap-6` apart; a form when given `onSubmit` | `onSubmit` |
| `Stack` | Pieces one under the other | `gap: 1.5 \| 2 \| 3 \| 4 \| 6` |
| `Action` | The screen's button | `look: 'primary' \| 'ghost'`, `size: 'md' \| 'lg'` [md], `block`, `submit`, `busy`, `aura` (the silver rim, for the one action the screen leads to), `icon`, `pick` (opens the file chooser) |
| `PhraseField` | A recovery phrase, one numbered box a word; a pasted phrase fills the boxes | `id`, `legend`, `wordLabel`, `words`, `onChange`, `error`, `onEnter` |
| `TextField` | A labelled line of text in a large field | `label`, `hint`, `quietLabel`, `icon`, `error`, `type: 'text' \| 'password'`, `maxlength`, `autocomplete`, `onEnter` |
| `Alert` | A message where the reader is looking | `look: 'line'` (red text under a field), `'box'` (a failure of the whole screen), `'note'` (news that is not a failure); `show`, `center` |
| `Modal` | A modal over a dimmed page, the browser's own `<dialog>` | `title`, `closeLabel`, `onClose`, `locked` |
| `Img` | A picture with its size written down, so nothing moves when it arrives | `width`, `height`, `size: 'sm' \| 'md' \| 'lg'` (w-24, w-40, w-64), `alt` (empty is decoration) |
| `PicturePicker` | A large round picture with a camera button | `src`, `label`, `onPick` |
| `PictureChoices` | A row of round pictures to choose one of | `items`, `value`, `src`, `label`, `legend` |
