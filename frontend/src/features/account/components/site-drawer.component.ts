import { Link, createEffect, onMount, h, For, componentScope } from 'azerothjs';

import BrandLogo from '../../../shared/ui/brand-logo.component.ts';
import BrandMark from '../../../shared/ui/brand-mark.component.ts';
import ThemePicker from '../../../shared/ui/theme-picker.component.ts';
import GameIcon from '../../games/components/game-icon.component.ts';
import SeatCount from '../../games/components/seat-count.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { GAMES } from '../../../shared/data/games.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { createDrag } from '../../../shared/lib/swipe.ts';
import { LOCALES, LOCALE_LABEL, useLocale } from '../../../shared/i18n/locale.store.ts';

export default function SiteDrawer(props: {
    open: boolean;
    close: () => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();

        const drag = createDrag({ axis: 'x', threshold: 80, velocity: 0.5 });

        let dialog: HTMLDialogElement | null = null;

        let captured = false;

        const toward = (x: number) => (locale.dir() === 'rtl' ? -x : x);

        const slide = (offset: number | null) =>
        {
            if (dialog !== null)
            {
                dialog.style.translate = offset === null ? '' : `${ locale.dir() === 'rtl' ? -offset : offset }px 0`;
                dialog.style.transition = offset === null ? '' : 'none';
            }
        };

        const sync = (open: boolean) =>
        {
            if (dialog === null)
            {
                return;
            }
            if (open && !dialog.open)
            {
                dialog.showModal();
            }
            if (!open && dialog.open)
            {
                dialog.close();
            }
        };
        createEffect(() => {
            sync(props.open);
        });
        onMount(() => {
            sync(props.open);
        });

        return h('dialog',
            {
                class: 'site-drawer fixed inset-y-0 inset-s-auto inset-e-0 w-[min(22rem,calc(100vw-3rem))] max-w-none h-dvh max-h-none m-0 px-0 py-[env(safe-area-inset-top)_env(safe-area-inset-bottom)] [border-block:0] [border-inline-end:0] [border-inline-start:1px_solid_var(--line)] bg-lifted text-text [box-shadow:var(--shadow-3)] [touch-action:pan-y] [translate:0_0] not-open:[translate:100%_0] rtl:not-open:[translate:-100%_0] [transition:translate_280ms_var(--ease-ui),display_280ms_allow-discrete,overlay_280ms_allow-discrete] motion-reduce:[transition:none] backdrop:bg-[color-mix(in_srgb,var(--sunk)_70%,transparent)] backdrop:[-webkit-backdrop-filter:blur(4px)] backdrop:[backdrop-filter:blur(4px)]',
                ref: (element: HTMLDialogElement) => dialog = element as HTMLDialogElement,
                'aria-label': () => locale.t('nav.menu'),
                onClose: () => props.close(),
                onClick: (event: PointerEvent) => event.target === dialog ? props.close() : undefined,
                onPointerdown: (event: PointerEvent) =>
                {
                    if (event.pointerType !== 'mouse')
                    {
                        captured = false;
                        drag.start(toward(event.clientX), event.clientY, runtime().clock.now());
                    }
                },
                onPointermove: (event: PointerEvent) =>
                {
                    if (!drag.active())
                    {
                        return;
                    }
                    const frame = drag.move(toward(event.clientX), event.clientY, runtime().clock.now());
                    if (frame.axis === 'x')
                    {
                        if (!captured)
                        {
                            (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
                            captured = true;
                        }
                        slide(frame.offset);
                    }
                },
                onPointerup: () =>
                {
                    if (!drag.active())
                    {
                        return;
                    }
                    const frame = drag.end(runtime().clock.now());
                    slide(null);
                    if (frame.axis === 'x' && frame.dismiss)
                    {
                        props.close();
                    }
                },
                onPointercancel: () =>
                {
                    drag.end(runtime().clock.now());
                    slide(null);
                }
            },
            h('div', { class: 'flex h-full flex-col' },
                h('div',
                    { class: 'page-pad flex h-15 shrink-0 items-center justify-between gap-3 border-b border-line' },
                    h('span', { class: 'flex items-center gap-2.5' },
                        BrandLogo({ size: 'md' }),
                        BrandMark({ class: 'text-ui-lg text-text' })
                    ),
                    IconButton({
                        icon: 'close',
                        get label() { return locale.t('nav.close'); },
                        onClick: () => props.close()
                    })
                ),
                h('div', { class: 'page-pad flex min-h-0 flex-1 flex-col gap-7 overflow-y-auto py-5' },
                    h('span', { class: 'glow-cta rounded-control' },
                        Button({
                            variant: 'primary',
                            size: 'lg',
                            leading: 'wallet',
                            block: true,
                            to: '/sign-in',
                            children: () => locale.t('nav.connect')
                        })
                    ),
                    h('section', { 'aria-labelledby': 'drawer-games', class: 'flex flex-col gap-2' },
                        h('h2', { id: 'drawer-games', class: 'label text-ui-xs text-faint' },
                            () => locale.t('nav.games')
                        ),
                        h('ul',
                            {
                                class: 'flex flex-col divide-y divide-line overflow-hidden rounded-panel border border-line bg-field'
                            },
                            For({
                                get each() { return GAMES; },
                                key: (game) => game.id,
                                children: (game) => h('li', {},
                                    Link({
                                        get to() { return `/app/games/${ game().slug }`; },
                                        class: 'flex w-full min-h-14 items-center gap-3 px-3 py-2 cursor-pointer [transition:background-color_150ms_var(--ease-ui)] [&:hover]:bg-raised focus-visible:bg-raised',
                                        children: () => [
                                            GameIcon({ get game() { return game().id; }, class: 'h-10 w-10 shrink-0' }),
                                            h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                                                h('span', { class: 'truncate text-ui-md font-semibold text-text' },
                                                    () => locale.t(game().nameKey)
                                                ),
                                                SeatCount({
                                                    get game() { return game(); },
                                                    class: 'text-ui-xs text-muted'
                                                })
                                            ),
                                            Icon({
                                                name: 'forward',
                                                get size() { return 16; },
                                                class: 'icon-flip shrink-0 text-faint'
                                            })
                                        ]
                                    })
                                )
                            })
                        )
                    ),
                    h('section', { 'aria-labelledby': 'drawer-theme', class: 'flex flex-col gap-2' },
                        h('h2', { id: 'drawer-theme', class: 'label text-ui-xs text-faint' },
                            () => locale.t('theme.label')
                        ),
                        ThemePicker({ block: true })
                    ),
                    h('section', { 'aria-labelledby': 'drawer-language', class: 'flex flex-col gap-2' },
                        h('h2', { id: 'drawer-language', class: 'label text-ui-xs text-faint' },
                            () => locale.t('locale.label')
                        ),
                        h('div',
                            {
                                class: 'grid w-full grid-cols-2 gap-1 rounded-control bg-sunk p-1',
                                role: 'group',
                                'aria-label': () => locale.t('locale.label')
                            },
                            For({
                                get each() { return LOCALES; },
                                key: (code) => code,
                                children: (code) => h('button',
                                    {
                                        type: 'button',
                                        lang: () => code(),
                                        class: () => [
                                            'flex h-11 min-w-0 items-center gap-2 rounded-[0.375rem] px-3 text-ui-sm font-semibold transition-colors duration-150',
                                            locale.locale() === code()
                                                ? 'cursor-default bg-raised text-text shadow-1'
                                                : 'cursor-pointer text-muted hover:text-text'
                                        ].join(' '),
                                        'aria-pressed': () => locale.locale() === code(),
                                        onClick: () => locale.setLocale(code())
                                    },
                                    h('img',
                                        {
                                            alt: '',
                                            width: '20',
                                            height: '15',
                                            loading: 'lazy',
                                            class: 'h-3.75 w-5 shrink-0 rounded-[2px] object-cover shadow-1',
                                            src: () => `/flags/${ code() }.svg`
                                        }
                                    ),
                                    h('span', { class: 'min-w-0 truncate' }, () => LOCALE_LABEL[code()])
                                )
                            })
                        )
                    )
                )
            )
        );
    });
}
