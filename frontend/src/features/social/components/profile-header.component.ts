import AiBadge from '../../games/components/ai-badge.component.ts';
import { Link, onCleanup, untrack, type Child, createMemo, createSignal, createEffect, h, Show, For, componentScope } from 'azerothjs';

import type { Progress } from '../../../shared/api/api.ts';
import { glowAround, revealAround, struckAt } from '../../../engine/looks/aura.ts';
import { frameOf, lookIn, setOf } from '../../../shared/ui/frames.ts';
import { coverOf, driftOver } from '../../../engine/looks/themes.ts';
import { createVoices, type SoundHandle } from '../../../engine/core/sound.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { copyText } from '../../../shared/lib/clipboard.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useSettings } from '../../account/stores/settings.store.ts';
import Avatar, { type Facade, type Presence } from '../../../shared/ui/avatar.ts';
import Tooltip from '../../../shared/ui/tooltip.ts';
import { COPY_CHIP } from '../../../shared/ui/variants.ts';

export interface ProfileStat
{
    label: string;
    value: number;
    to?: string;
    /** Said when the card is pointed at, for a figure its label alone does not explain. */
    hint?: string;
}

const DAY_MS = 86_400_000;

export default function ProfileHeader(props: {
    person: Facade & { handle: string; ai?: boolean; nameplate?: string | undefined };
    presence: Presence;
    stats: ProfileStat[];
    progress?: Progress | null;
    mine?: boolean;
    bio?: string;
    eyebrow?: Child;
    badges?: Child;
    corner?: Child;
    joined?: string;
    pictureLabel?: string;
    onPicture?: () => void;
    actions?: Child;
    theme?: string;
    effect?: string;
    /** Drawn inside another page to show a look (the fitting room), so the name is not that page's heading. */
    preview?: boolean;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const settings = useSettings();
        const progress = createMemo(() => props.progress ?? null);
        const title = createMemo(() => props.person.displayName === '' ? props.person.handle : props.person.displayName);
        const preview = createMemo(() => props.preview === true);
        const titleClass = createMemo(() => [ 'title min-w-0 truncate text-ui-2xl @xl:text-ui-3xl', props.person.displayName === '' ? 'sr-only' : '' ].filter(Boolean).join(' '));
        const through = createMemo(() => { const progressNow = progress(); return progressNow === null || progressNow.span <= 0
            ? 0
            : Math.min(100, Math.round((progressNow.into / progressNow.span) * 100)); });
        // How long the person has been here, as one more card beside the others: a count of days reads at
        // a glance where a month and year has to be worked out.
        const cards = createMemo((): ProfileStat[] =>
        {
            const joined = Date.parse(props.joined ?? '');

            return Number.isNaN(joined)
                ? props.stats
                : [...props.stats, {
                    label: locale.t('profile.stat.days'),
                    value: Math.max(0, Math.floor((Date.now() - joined) / DAY_MS)),
                    hint: locale.t('profile.joined', { date: locale.date(new Date(joined), { dateStyle: 'long' }) })
                }];
        });
        const worn = createMemo(() => frameOf(props.person.deco));
        const framed = createMemo(() => worn() !== null);
        const themed = createMemo(() => coverOf(props.theme));
        const covered = createMemo(() => themed() !== null);
        const cover = createMemo(() =>
        {
            const themedNow = themed();
            return themedNow === null ? '' : `/covers/${ themedNow }.svg`;
        });
        const revealed = createMemo(() => lookIn('effect', props.effect));
        const set = createMemo(() => setOf({ deco: props.person.deco, effect: props.effect, theme: props.theme, nameplate: props.person.nameplate }));
        const whole = createMemo(() => set() !== null);
        const sigilFile = createMemo(() =>
        {
            const setNow = set();
            return setNow === null ? '' : `/sigils/${ setNow }.svg`;
        });
        const [picture, setPicture] = createSignal<HTMLElement | null>(null);
        const [head, setHead] = createSignal<HTMLElement | null>(null);
        const [band, setBand] = createSignal<HTMLElement | null>(null);
        const [sigil, setSigil] = createSignal<HTMLElement | null>(null);
        let stopAura = () => undefined as void;

        let stopAmbient = () => undefined as void;

        let stopReveal = () => undefined as void;

        let voices: SoundHandle | null = null;

        let shown = false;
        createEffect(() => {
            const frame = worn();
            const box = picture();
            const area = head();

            untrack(() =>
            {
                stopAura();
                stopAura = frame === null || box === null ? () => undefined : glowAround(box, frame, area ?? box);
            });
        });
        createEffect(() => {
            const collection = themed();
            const where = band();

            untrack(() =>
            {
                stopAmbient();
                stopAmbient = collection === null || where === null ? () => undefined : driftOver(where, collection);
            });
        });
        createEffect(() => {
            const collection = revealed();
            const box = picture();
            const area = head();
            const full = whole();
            const mark = sigil();

            untrack(() =>
            {
                if (shown || collection === null || box === null || area === null || (full && mark === null))
                {
                    return;
                }
                shown = true;
                const heard = createVoices(settings.settings().sound);
                voices = heard;
                heard.wear([collection]);
                void heard.ready().then(() =>
                {
                    if (voices !== heard)
                    {
                        return;
                    }

                    stopReveal = revealAround(area, box, collection, full ? mark : null, () =>
                    {
                        heard.play(`${ collection }.reveal`);

                        if (full)
                        {
                            heard.play(`${ collection }.strike`, { after: struckAt(collection) / 1000 });
                        }
                    });
                });
            });
        });
        createEffect(() => {
            const on = settings.settings().sound;

            untrack(() => voices?.setEnabled(on));
        });
        onCleanup(() =>
        {
            voices?.dispose();
            voices = null;
            stopAura();
            stopAmbient();
            stopReveal();
        });

        return h('section',
            {
                class: 'hero-surface relative overflow-hidden rounded-hero',
                'aria-labelledby': 'profile-title',
                ref: (element: HTMLElement) => setHead.set(element)
            },
            h('div',
                {
                    class: 'relative h-24 overflow-hidden @xl:h-32 [background:linear-gradient(120deg,hsl(var(--hue)_62%_42%/0.55),hsl(var(--hue)_55%_28%/0.25)_55%,transparent),radial-gradient(90%_140%_at_85%_0%,color-mix(in_oklab,var(--accent)_30%,transparent),transparent_65%)]',
                    'aria-hidden': 'true',
                    style: () => `--hue: ${ props.person.hue }`,
                    ref: (element: HTMLDivElement) => setBand.set(element)
                },
                Icon({
                    name: 'games',
                    get size() { return 260; },
                    class: 'pointer-events-none absolute -end-10 -top-16 text-text opacity-[0.07] icon-flip'
                }),
                Show({
                    get when() { return covered(); },
                    children: () => h('img',
                        {
                            alt: '',
                            decoding: 'async',
                            class: 'absolute inset-0 h-full w-full object-cover',
                            src: () => cover(),
                            'data-cover': () => themed()
                        }
                    )
                })
            ),
            Show({
                get when() { return props.corner !== undefined; },
                children: () => h('div',
                    {
                        class: 'absolute end-3 top-3 z-1 flex items-center gap-1 coarse:gap-3 rounded-full border border-line/70 bg-void/50 p-1 backdrop-blur-md'
                    },
                    () => props.corner
                )
            }),
            h('div', { class: 'relative flex flex-col gap-4 px-4 pb-5 @xl:px-7 @xl:pb-7' },
                h('div', { class: '-mt-12 flex items-end justify-between gap-3 @xl:-mt-14' },
                    h('span',
                        {
                            class: () => [
                                'relative shrink-0 rounded-full',
                                framed()
                                    ? ''
                                    : 'bg-gradient-to-br from-accent to-accent-fill p-[3px] shadow-[0_0_28px_-6px_var(--accent)]'
                            ].join(' '),
                            ref: (element: HTMLSpanElement) => setPicture.set(element)
                        },
                        Show({
                            get when() { return props.onPicture !== undefined; },
                            fallback: () => Avatar({
                                get person() { return ({ ...props.person, displayName: title() }); },
                                size: '2xl',
                                class: 'ring-4 ring-field @xl:h-28 @xl:w-28'
                            }),
                            children: () => h('button',
                                {
                                    type: 'button',
                                    class: 'block cursor-pointer rounded-full',
                                    'aria-label': () => props.pictureLabel ?? title(),
                                    onClick: () => props.onPicture?.()
                                },
                                Avatar({
                                    get person() { return ({ ...props.person, displayName: title() }); },
                                    size: '2xl',
                                    class: 'ring-4 ring-field @xl:h-28 @xl:w-28'
                                }),
                                // A camera on the picture's edge says it can be changed; it is part of the one button, so there is one stop for the keyboard.
                                h('span',
                                    {
                                        class: 'absolute end-0 bottom-0 z-3 flex size-8 items-center justify-center rounded-full border-2 border-field bg-raised text-text shadow-2 transition-colors hover:bg-lifted',
                                        'aria-hidden': 'true'
                                    },
                                    Icon({ name: 'camera', get size() { return 16; } })
                                )
                            )
                        }),
                        Show({
                            get when() { return whole(); },
                            children: () => h('img',
                                {
                                    alt: '',
                                    width: '36',
                                    height: '36',
                                    decoding: 'async',
                                    class: 'pointer-events-none absolute -top-[6.25%] left-1/2 z-2 w-[30%] -translate-x-1/2 -translate-y-1/2',
                                    src: () => sigilFile(),
                                    'data-set-sigil': () => set() ?? '',
                                    ref: (element: HTMLImageElement) => setSigil.set(element)
                                }
                            )
                        })
                    )
                ),
                h('div', { class: 'grid gap-5 @2xl:grid-cols-[minmax(0,1fr)_auto] @2xl:items-start' },
                    h('div', { class: 'flex min-w-0 flex-col gap-4' },
                        h('div', { class: 'flex min-w-0 flex-col gap-1' },
                            Show({
                                get when() { return props.eyebrow !== undefined; },
                                children: () => h('div', { class: 'hidden pb-1 coarse:py-2.5 has-[*]:flex' },
                                    () => props.eyebrow
                                )
                            }),
                            // The name and the handle it is reached by, side by side: the handle is copied to be shared, so it sits where the name is read.
                            h('div', { class: 'mt-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1' },
                                // Online is a dot before the name, nothing when they are not; the word is for screen readers.
                                Show({
                                    get when() { return props.presence === 'online'; },
                                    children: () => h('span', { class: 'flex shrink-0 items-center' },
                                        h('span', { class: 'h-2 w-2 rounded-full bg-live shadow-[0_0_8px_var(--live)]', 'aria-hidden': 'true' }),
                                        h('span', { class: 'sr-only' }, () => locale.t('common.online'))
                                    )
                                }),
                                Show({
                                    get when() { return preview(); },
                                    fallback: () => h('h1', { id: 'profile-title', dir: 'auto', class: () => titleClass() },
                                        () => title()
                                    ),
                                    children: () => h('h2', { id: 'profile-title', dir: 'auto', class: () => titleClass() },
                                        () => title()
                                    )
                                }),
                                h('div', { class: 'flex min-w-0 items-center gap-2' },
                                    AiBadge({ get ai() { return props.person.ai; } }),
                                    h('button',
                                        {
                                            type: 'button',
                                            class: COPY_CHIP,
                                            'aria-label': () => locale.t('profile.handleCopy'),
                                            onClick: () => void copyText(`@${ props.person.handle }`, 'profile.handleCopied', { dedupe: 'profile.handle' })
                                        },
                                        Icon({ name: 'at', get size() { return 12; }, class: 'shrink-0 text-live' }),
                                        h('span', { class: 'truncate', dir: 'ltr' }, () => props.person.handle),
                                        Icon({ name: 'copy', get size() { return 12; }, class: 'shrink-0 text-accent' })
                                    )
                                )
                            ),
                            Show({
                                get when() { return (props.bio ?? '') !== ''; },
                                children: () => h('p', { class: 'mt-2 max-w-[56ch] text-ui-md text-text rtl:text-right', dir: 'auto' },
                                    () => props.bio ?? ''
                                )
                            }),
                            h('div', { class: 'mt-1 flex flex-wrap items-center gap-2 empty:hidden' },
                                () => props.badges
                            )
                        ),
                        h('div', { class: '@container/stats' },
                            h('div',
                                {
                                    class: 'flex flex-col gap-4 @xl/stats:flex-row @xl/stats:items-center @xl/stats:gap-6'
                                },
                                Show({
                                    get when() { return progress() !== null; },
                                    children: () => h('div',
                                        {
                                            class: 'flex min-w-0 flex-col gap-1.5 @xl/stats:w-48 @xl/stats:shrink-0 @xl/stats:border-e @xl/stats:border-line @xl/stats:pe-6'
                                        },
                                        h('div', { class: 'flex items-baseline justify-between gap-3' },
                                            Tooltip({
                                                get label()
                                                {
                                                    return locale.t(
                                                        props.mine === true ? 'level.honestMine' : 'level.honest'
                                                    );
                                                },
                                                side: 'bottom',
                                                children: () => h('span', { class: 'text-ui-lg font-bold text-text' },
                                                    () => locale.t(
                                                        'level.title',
                                                        { level: locale.n(progress()!.level) }
                                                    )
                                                )
                                            }),
                                            h('span', { class: 'shrink-0 text-ui-xs text-muted' },
                                                h('span', { class: 'tally' }, () => locale.n(progress()!.xp)),
                                                ' ',
                                                () => locale.t('level.xp')
                                            )
                                        ),
                                        h('span',
                                            {
                                                class: 'block h-1.5 w-full overflow-hidden rounded-full bg-sunk',
                                                role: 'progressbar',
                                                'aria-label': () => locale.t(
                                                    'level.title',
                                                    { level: locale.n(progress()!.level) }
                                                ),
                                                'aria-valuemin': () => 0,
                                                'aria-valuemax': () => progress()!.span,
                                                'aria-valuenow': () => progress()!.into,
                                                'aria-valuetext': () =>
                                                {
                                                    const progressNow = progress();
                                                    return locale.t(
                                                        'level.toNext',
                                                        {
                                                            xp: locale.n(
                                                                Math.max(0, progressNow!.span - progressNow!.into)
                                                            ),
                                                            level: locale.n(progressNow!.level + 1)
                                                        }
                                                    );
                                                }
                                            },
                                            h('span',
                                                {
                                                    class: 'block h-full rounded-full bg-accent transition-[width] duration-500',
                                                    style: () => `width: ${ through() }%`
                                                }
                                            )
                                        ),
                                        h('span', { class: 'sr-only' },
                                            () => locale.t(props.mine === true ? 'level.honestMine' : 'level.honest')
                                        )
                                    )
                                }),
                                h('dl', { class: 'grid min-w-0 grid-cols-2 gap-2 @xl/stats:flex-1' },
                                    For({
                                        get each() { return cards(); },
                                        key: (stat) => stat.label,
                                        children: (stat) => h('div',
                                            {
                                                class: 'group relative flex min-w-0 flex-col gap-0.5 rounded-tile border border-line bg-sunk/60 px-3 py-2.5 transition-colors has-[a:hover]:border-line-strong',
                                                title: () => stat().hint
                                            },
                                            h('dt',
                                                {
                                                    class: 'order-2 hyphens-auto wrap-break-word text-ui-xs text-muted group-has-[a]:text-accent'
                                                },
                                                () => stat().label
                                            ),
                                            h('dd',
                                                {
                                                    class: 'tally order-1 rtl:text-right text-ui-2xl font-bold text-text transition-colors group-has-[a:hover]:text-accent'
                                                },
                                                () => locale.n(stat().value),
                                                Show({
                                                    get when() { return stat().to !== undefined; },
                                                    children: () => Link({
                                                        get to() { return stat().to!; },
                                                        class: 'absolute inset-0 rounded-tile',
                                                        get 'aria-label'()
                                                        {
                                                            const statNow = stat();
                                                            return `${ locale.n(statNow.value) } ${ statNow.label }`;
                                                        }
                                                    })
                                                })
                                            )
                                        )
                                    })
                                )
                            )
                        )
                    ),
                    Show({
                        get when() { return props.actions !== undefined; },
                        // A wrapping row, not two fixed columns: two buttons share a line only when both
                        // labels fit, so "Cancel request" and its longer translations never break in two.
                        children: () => h('div', { class: 'flex flex-wrap gap-2 @2xl:w-56 @2xl:flex-col @2xl:flex-nowrap' },
                            () => props.actions
                        )
                    })
                )
            )
        );
    });
}
