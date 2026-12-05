import BrandLogo from '../../shared/ui/brand-logo.ts';
import { Link, useMatch, useNavigate, createMemo, onMount, h, Show, componentScope } from 'azerothjs';

import Icon from '../../shared/icons/icon.component.ts';
import { parentOf, routeMeta } from '../../shared/lib/route-meta.ts';
import { useDevice } from '../../shared/stores/device.store.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import { useNotifications } from '../../features/notifications/stores/notifications.store.ts';
import { useAccount } from '../../features/account/stores/account.store.ts';
import { useSettings } from '../../features/account/stores/settings.store.ts';
import { leave, useShell } from '../../shared/stores/shell.store.ts';
import BrandMark from '../../shared/ui/brand-mark.ts';
import { RAIL } from './nav-items.ts';
import Avatar from '../../shared/ui/avatar.ts';
import Button from '../../shared/ui/button.ts';
import IconButton from '../../shared/ui/icon-button.ts';

export default function TopBar()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const device = useDevice();
        const account = useAccount();
        const shell = useShell();
        const settings = useSettings();
        const notifications = useNotifications();
        const match = useMatch();
        const { navigate, back, replace } = useNavigate();
        const meta = createMemo(() => routeMeta(match()));
        const claimed = createMemo(() => shell.title());
        const title = createMemo(() =>
        {
            const claimedNow = claimed();
            const metaNow = meta();
            if (claimedNow !== null)
            {
                return typeof claimedNow === 'string' ? claimedNow : claimedNow.text;
            }
            return metaNow.title === undefined ? '' : locale.t(metaNow.title);
        });
        /** The name a page sets apart after its words, drawn in the accent colour. */
        const named = createMemo(() =>
        {
            const claimedNow = claimed();
            return claimedNow === null || typeof claimedNow === 'string' ? null : claimedNow.name;
        });
        const phone = createMemo(() => device.posture() === 'phone');
        const destination = createMemo(() => RAIL.some((item) => item.to === match()?.pathname));
        const parent = createMemo(() => meta().immersive === true || (!phone() && destination()) ? undefined : parentOf(match()));
        const titled = createMemo(() => phone() && parent() !== undefined);
        const goBack = () => leave({ back, replace }, shell.depth(), parent());
        const unread = createMemo(() => notifications.unread());
        const collapsible = createMemo(() => device.posture() === 'sidebar');
        const table = createMemo(() =>
        {
            const metaNow = meta();
            return metaNow.immersive === true && metaNow.messenger !== true;
        });
        const open = createMemo(() => table() ? settings.settings().tableSidebarOpen : settings.settings().sidebarOpen);
        const toggle = () => { const openNow = open(); return settings.update(table() ? { tableSidebarOpen: !openNow } : { sidebarOpen: !openNow }); };
        onMount(() => {
            const onKey = (event: KeyboardEvent) =>
            {
                if ((event.key !== '/' && event.key !== '[') || event.defaultPrevented || device.posture() === 'phone')
                {
                    return;
                }
                const target = event.target;
                const editable = target instanceof HTMLElement
                    && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
                if (editable || event.metaKey || event.ctrlKey || event.altKey)
                {
                    return;
                }
                if (event.key === '[')
                {
                    if (collapsible())
                    {
                        event.preventDefault();
                        toggle();
                    }
                    return;
                }
                event.preventDefault();
                navigate('/app/search');
            };

            window.addEventListener('keydown', onKey);
            return () => window.removeEventListener('keydown', onKey);
        });

        // The bar is drawn only where it has a way back: a top-level page (Home, Games, Me…) carries its
        // own heading, and the brand over it was only a second header.
        //
        // It is not pinned: it lies over the top of the page and slides up as far as the page has
        // scrolled (`--page-y`, which the page sets), so it leaves with the page's first lines. A page
        // whose own scroller is inside it (a chat) never scrolls, so there the bar stays put.
        return Show({ get when() { return parent() !== undefined; }, children: () => h('header',
            {
                class: 'app-chrome z-topbar safe-t absolute inset-x-0 top-0 bg-void/85 backdrop-blur-md [translate:0_calc(-1*min(var(--page-y,0px),100%))]'
            },
            h('div', { class: 'flex h-[var(--topbar-h)] w-full items-center gap-1.5 px-3 sm:gap-2 sm:px-6' },
                Show({
                    get when() { return collapsible(); },
                    children: () => IconButton({
                        get icon() { return open() ? 'sidebar-close' : 'sidebar-open'; },
                        get label() { return locale.t(open() ? 'app.sidebar.collapse' : 'app.sidebar.expand'); },
                        variant: 'ghost',
                        flip: true,
                        onClick: () => toggle()
                    })
                }),
                Show({
                    get when() { return titled(); },
                    children: () => h('p',
                        {
                            class: 'min-w-0 flex-1 truncate text-ui-lg font-bold text-text',
                            dir: 'auto',
                            'data-bar-title': true
                        },
                        () => title(),
                        Show({
                            get when() { return named() !== null; },
                            children: () => [' ', h('span', { class: 'text-accent', 'data-bar-name': true }, () => named())]
                        })
                    )
                }),
                Show({
                    get when() { return phone(); },
                    fallback: () => h('div',
                        {
                            class: () => [
                                'flex min-w-0 flex-1 justify-center',
                                meta().tab === 'search' ? 'invisible' : ''
                            ].join(' ')
                        },
                        Link({
                            to: '/app/search',
                            class: 'flex h-10 w-full max-w-[30rem] items-center gap-2.5 rounded-full border border-line bg-sunk px-4 text-ui-sm text-faint transition-colors duration-150 hover:border-line-strong hover:text-muted coarse:h-11',
                            children: () => [
                                Icon({ name: 'search', get size() { return 16; }, class: 'shrink-0' }),
                                h('span', { class: 'min-w-0 flex-1 truncate' },
                                    () => locale.t('app.search.placeholder')
                                ),
                                h('kbd',
                                    {
                                        class: 'shrink-0 rounded-[0.3rem] border border-line bg-field px-1.5 font-ui text-ui-2xs font-semibold text-faint',
                                        'aria-hidden': 'true'
                                    },
                                    '/'
                                )
                            ]
                        })
                    ),
                    children: () => Show({
                        get when() { return !titled(); },
                        children: () => h('div', { class: 'flex min-w-0 flex-1 items-center' },
                            Link({
                                to: '/app',
                                class: 'flex h-11 min-w-0 items-center gap-2.5 rounded-full pe-2',
                                get 'aria-label'() { return locale.t('app.nav.home'); },
                                children: () => [
                                    BrandLogo({ size: 'md' }),
                                    BrandMark({ class: 'truncate text-ui-lg text-text' })
                                ]
                            })
                        )
                    })
                }),
                // The open page's own actions, just before the way back.
                Show({
                    get when() { return shell.actions(); },
                    children: () => h('span', { class: 'contents' }, shell.actions()!())
                }),
                // The way back is a close button at the far end, where a sheet keeps its own.
                Show({
                    get when() { return parent() !== undefined; },
                    children: () => IconButton({
                        icon: 'close',
                        get label() { return locale.t('common.close'); },
                        variant: 'ghost',
                        get onClick() { return goBack; }
                    })
                }),
                Show({
                    get when() { return !phone(); },
                    children: () => h('span', { class: 'glow-cta me-1 hidden rounded-control lg:flex' },
                        Button({
                            variant: 'primary',
                            size: 'sm',
                            leading: 'play',
                            to: '/app/games',
                            children: () => locale.t('games.play')
                        })
                    )
                }),
                Show({
                    get when() { return !phone(); },
                    children: () => [
                        IconButton({
                            icon: 'bell',
                            get label() { return locale.t('app.nav.notifications'); },
                            to: '/app/notifications',
                            get count() { return unread(); },
                            get current() { return meta().tab === 'notifications'; }
                        }),
                        Link({
                            to: '/app/me',
                            get 'aria-current'() { return meta().tab === 'me' ? 'page' : undefined; },
                            class: 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full ring-accent ring-offset-2 ring-offset-void aria-[current=page]:ring-2',
                            get 'aria-label'() { return locale.t('app.nav.profile'); },
                            children: () => Avatar({ get person() { return account.user(); }, size: 'sm' })
                        })
                    ]
                })
            )
        ) });
    });
}
