export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'bare' | 'destructive' | 'destructive-ghost' | 'live';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';
export type Tone = 'neutral' | 'accent' | 'live' | 'gold' | 'win' | 'danger' | 'madder' | 'epic';
export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
export type BadgeVariant = 'solid' | 'soft' | 'outline';
export type BadgeSize = 'sm' | 'md';

export type PanelTone = 'field' | 'sunk' | 'accent' | 'live' | 'danger' | 'dashed';
export type PanelPad = 'none' | 'sm' | 'md' | 'lg';
export type PanelStack = 'none' | 'sm' | 'md';

export const BUTTON_VARIANT: Record<ButtonVariant, string> = {
    primary: 'action-primary',
    secondary: 'bg-raised text-text hover:bg-[color-mix(in_srgb,var(--accent)_15%,var(--raised))] active:brightness-95',
    outline: 'border border-line-strong text-text hover:border-accent hover:text-accent',
    ghost: 'text-muted hover:bg-raised hover:text-text',
    bare: 'text-muted hover:text-text',
    destructive: 'bg-danger/15 text-danger hover:bg-danger/25',
    'destructive-ghost': 'text-danger hover:bg-danger/10 active:bg-danger/15',
    live: 'bg-live text-bright-ink hover:brightness-110 active:brightness-95'
};

export const BUTTON_SIZE: Record<ButtonSize, string> = {
    xs: 'h-8 gap-1.5 px-3 text-ui-sm coarse:before:absolute coarse:before:-inset-y-1.5 coarse:before:inset-x-0',
    sm: 'h-8 coarse:h-11 gap-1.5 px-3 text-ui-sm',
    md: 'h-10 coarse:h-11 gap-2 px-4 text-ui-base',
    lg: 'h-12 gap-2.5 px-6 text-ui-md'
};

export const ICON_BUTTON_SIZE: Record<ButtonSize, string> = {
    xs: 'h-8 w-8 coarse:before:absolute coarse:before:-inset-1.5',
    sm: 'h-8 w-8 coarse:h-11 coarse:w-11',
    md: 'h-10 w-10 coarse:h-11 coarse:w-11',
    lg: 'h-12 w-12'
};

export const COPY_CHIP = 'relative inline-flex h-6 min-w-0 max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-line bg-raised px-2.5 text-ui-xs font-semibold text-muted transition-colors hover:border-accent hover:text-text coarse:before:absolute coarse:before:-inset-y-2.75 coarse:before:inset-x-0';

/**
 * A link of words alone in a row, beside a heading or under a line: under a finger its reach is the
 * 20px line and 12px above and below it, the 44px a finger needs, and the row keeps its height. Two
 * of them stacked closer than 24px would reach into each other, so those grow instead.
 */
export const ROW_LINK = 'relative text-ui-sm font-semibold text-accent hover:underline coarse:before:absolute coarse:before:-inset-y-3 coarse:before:inset-x-0';

export const TONE_FILL: Record<Tone, string> = {
    neutral: 'bg-raised text-text',
    accent: 'bg-accent-fill text-accent-ink',
    live: 'bg-live text-bright-ink',
    gold: 'bg-gold text-bright-ink',
    win: 'bg-win text-bright-ink',
    danger: 'bg-danger-fill text-accent-ink',
    madder: 'bg-madder text-bright-ink',
    epic: 'bg-epic text-bright-ink'
};

export const TONE_SOFT: Record<Tone, string> = {
    neutral: 'bg-raised text-muted',
    accent: 'bg-accent/15 text-accent',
    live: 'bg-live/15 text-live',
    gold: 'bg-gold/15 text-gold',
    win: 'bg-win/15 text-win',
    danger: 'bg-danger/15 text-danger',
    madder: 'bg-madder/15 text-madder',
    epic: 'bg-epic/15 text-epic'
};

export const TONE_OUTLINE: Record<Tone, string> = {
    neutral: 'border border-line-strong text-muted',
    accent: 'border border-accent/50 text-accent',
    live: 'border border-live/50 text-live',
    gold: 'border border-gold/50 text-gold',
    win: 'border border-win/50 text-win',
    danger: 'border border-danger/50 text-danger',
    madder: 'border border-madder/50 text-madder',
    epic: 'border border-epic/50 text-epic'
};

export const TONE_DOT: Record<Tone, string> = {
    neutral: 'bg-faint',
    accent: 'bg-accent',
    live: 'bg-live',
    gold: 'bg-gold',
    win: 'bg-win',
    danger: 'bg-danger',
    madder: 'bg-madder',
    epic: 'bg-epic'
};

export const TONE_PILL: Record<Tone, string> = {
    neutral: 'border-line bg-raised text-muted',
    accent: 'border-accent/30 bg-accent/12 text-muted',
    live: 'border-live/30 bg-live/12 text-text',
    gold: 'border-gold/30 bg-gold/12 text-muted',
    win: 'border-win/30 bg-win/12 text-text',
    danger: 'border-danger/30 bg-danger/12 text-text',
    madder: 'border-madder/30 bg-madder/12 text-text',
    epic: 'border-epic/30 bg-epic/12 text-text'
};

export const BADGE_SIZE: Record<BadgeSize, string> = {
    sm: 'h-4 min-w-4 px-1 text-ui-2xs',
    md: 'h-5 min-w-5 px-1.5 text-ui-xs'
};

export const BADGE_DOT_SIZE: Record<BadgeSize, string> = {
    sm: 'h-1.5 w-1.5',
    md: 'h-2 w-2'
};

export const AVATAR_SIZE: Record<AvatarSize, string> = {
    xs: 'h-6 w-6 text-ui-2xs',
    sm: 'h-8 w-8 text-ui-xs',
    md: 'h-10 w-10 text-ui-base',
    lg: 'h-13 w-13 text-ui-lg',
    xl: 'h-18 w-18 text-ui-2xl',
    '2xl': 'h-24 w-24 text-ui-4xl'
};

export const AVATAR_DOT: Record<AvatarSize, string> = {
    xs: 'h-2 w-2 ring-1',
    sm: 'h-2.5 w-2.5 ring-2',
    md: 'h-3 w-3 ring-2',
    lg: 'h-3.5 w-3.5 ring-2',
    xl: 'h-4 w-4 ring-[3px]',
    '2xl': 'h-5 w-5 ring-4'
};

export const PANEL_TONE: Record<PanelTone, string> = {
    field: 'panel-surface border border-line',
    sunk: 'border border-line bg-sunk',
    accent: 'border border-accent/40 bg-accent/5',
    live: 'border border-live/40 bg-live/5',
    danger: 'border border-danger/40 bg-danger/5',
    dashed: 'border border-dashed border-line'
};

export const PANEL_HOVER: Record<PanelTone, string> = {
    field: 'hover:border-line-strong hover:bg-raised',
    sunk: 'hover:border-line-strong',
    accent: 'hover:bg-accent/10',
    live: 'hover:bg-live/10',
    danger: 'hover:bg-danger/10',
    dashed: 'hover:border-line-strong'
};

export const PANEL_PAD: Record<PanelPad, string> = {
    none: '',
    sm: 'p-3',
    md: 'p-4',
    lg: 'p-6'
};

export const PANEL_STACK: Record<PanelStack, string> = {
    none: '',
    sm: 'flex flex-col gap-3',
    md: 'flex flex-col gap-4'
};

export const PANEL_GLOW: Record<PanelTone, string> = {
    field: '',
    sunk: '',
    accent: 'shadow-glow-accent',
    live: 'shadow-glow-live',
    danger: '',
    dashed: ''
};

export const MEDAL = [
    'relative flex flex-none items-center justify-center inline-11 block-11 rounded-[999px]',
    '[--metal-light:#E3B998] [--metal:#B98C6C] [--metal-dark:#76543D]',
    'text-[color-mix(in_oklab,var(--metal-dark)_80%,black)]',
    '[background:radial-gradient(circle_at_34%_28%,var(--metal-light),var(--metal)_55%,var(--metal-dark))]',
    '[box-shadow:inset_0_0_0_2px_rgb(255_255_255/0.35),inset_0_-3px_6px_rgb(0_0_0/0.25),0_0_0_2px_var(--metal-dark),0_6px_14px_-6px_rgb(0_0_0/0.7)]',
    'data-[tier=silver]:[--metal-light:#F8FAFC] data-[tier=silver]:[--metal:#CBD5E1] data-[tier=silver]:[--metal-dark:#6B7A90]',
    'data-[tier=gold]:[--metal-light:#F5E4B8] data-[tier=gold]:[--metal:#CFAD70] data-[tier=gold]:[--metal-dark:#84643E]',
    'data-[tier=gold]:[box-shadow:inset_0_0_0_2px_rgb(255_255_255/0.4),inset_0_-3px_6px_rgb(0_0_0/0.22),0_0_0_2px_var(--metal-dark),0_0_16px_-2px_rgb(207_173_112/0.55)]',
    'data-[tier=platinum]:[--metal-light:#F1F5FF] data-[tier=platinum]:[--metal:#A9B8E0] data-[tier=platinum]:[--metal-dark:#4E5C8C]',
    'data-[tier=platinum]:[box-shadow:inset_0_0_0_2px_rgb(255_255_255/0.5),inset_0_-3px_6px_rgb(0_0_0/0.2),0_0_0_2px_var(--metal-dark),0_0_16px_-2px_rgb(169_184_224/0.55)]',
    'data-[tier=diamond]:[--metal-light:#F0FDFF] data-[tier=diamond]:[--metal:#67E8F9] data-[tier=diamond]:[--metal-dark:#0E7490]',
    'data-[tier=diamond]:[background:conic-gradient(from_45deg_at_50%_50%,rgb(255_255_255/0.35),transparent_25%,rgb(255_255_255/0.25)_50%,transparent_75%,rgb(255_255_255/0.35)),radial-gradient(circle_at_34%_28%,var(--metal-light),var(--metal)_55%,var(--metal-dark))]',
    'data-[tier=diamond]:[box-shadow:inset_0_0_0_2px_rgb(255_255_255/0.55),inset_0_-3px_6px_rgb(0_0_0/0.2),0_0_0_2px_var(--metal-dark),0_0_20px_-2px_rgb(103_232_249/0.65)]',
    'data-[tier=locked]:text-faint data-[tier=locked]:[background:var(--sunk)] data-[tier=locked]:[box-shadow:inset_0_0_0_1px_var(--line-strong)]'
].join(' ');

export const CHAT_WELL = '[background:radial-gradient(circle_at_1px_1px,color-mix(in_oklab,var(--line)_70%,transparent)_1px,transparent_1.5px)_0_0/22px_22px,linear-gradient(to_bottom,var(--sunk),color-mix(in_oklab,var(--sunk)_70%,var(--void)))]';

/** The box a screen's field is typed in (`TextField`, `PhraseField`): a well, ringed as a whole when its input has the keyboard. */
export const FIELD_BOX = [
    'flex w-full cursor-text items-center rounded-control border bg-sunk text-text',
    'transition-colors duration-150 focus-within:outline-2 focus-within:outline-offset-3 focus-within:outline-accent'
].join(' ');

/** The input inside a `FIELD_BOX`, which draws the ring the input would otherwise draw on itself. */
export const FIELD_INPUT = 'h-full min-w-0 grow bg-transparent text-ui-input text-text outline-none placeholder:text-faint';

/** Frosted glass for a surface over the onboarding's sky. Its radius and shadow are the surface's own. */
export const GLASS_SHEET = [
    'border border-[color-mix(in_oklab,var(--accent)_30%,transparent)]',
    'bg-[color-mix(in_oklab,var(--accent-fill)_12%,color-mix(in_oklab,var(--field)_55%,transparent))]',
    'bg-[linear-gradient(180deg,color-mix(in_oklab,var(--accent)_12%,transparent),transparent_40%)]',
    'backdrop-blur-xl backdrop-saturate-150'
].join(' ');

/** A pane of glass for a control on the glass card or over the sky. `GLASS_EDGE` is its border, `GLASS_HOVER` a pressable pane's hover. */
export const GLASS_PANE = [
    'rounded-[0.75rem] backdrop-blur-md',
    'bg-[color-mix(in_oklab,var(--lifted)_40%,transparent)] shadow-[inset_0_1px_0_color-mix(in_oklab,var(--accent)_30%,transparent)]'
].join(' ');

export const GLASS_EDGE = 'border-[color-mix(in_oklab,var(--accent)_35%,transparent)]';

export const GLASS_HOVER = 'hover:bg-[color-mix(in_oklab,var(--lifted)_65%,transparent)]';

/** A `FIELD_BOX`'s edge: red while what is in it is wrong. */
export const FIELD_EDGE: Record<'right' | 'wrong', string> = {
    right: 'border-line hover:border-line-strong',
    wrong: 'border-danger'
};
