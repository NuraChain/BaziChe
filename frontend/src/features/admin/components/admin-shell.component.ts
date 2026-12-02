import { ErrorBoundary, Link, Outlet, untrack, useHead, useRoute, type MountNode, onMount, createMemo, createEffect, h, For, Show, componentScope } from 'azerothjs';

import { may } from '../../../../../backend/src/contract.ts';

import '../../../shared/icons/all.ts';
import '../../../locales/app-catalogue.ts';
import '../../../locales/admin-catalogue.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import type { IconName } from '../../../shared/icons/all.ts';
import { groupsFor, sectionsFor, tabsFor, type AdminSection, type SectionGroup } from '../lib/admin-sections.ts';
import { ROLE_WORDS } from '../lib/staff-words.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useReports } from '../stores/reports.store.ts';
import { useSession } from '../../account/stores/session.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import OverlayHost from '../../../shared/ui/overlay-host.component.ts';
import PageFailed from '../../../shared/ui/page-failed.component.ts';
import { watchSignedOut } from '../../account/components/sign-out.ts';
import SkipLink from '../../../shared/ui/skip-link.component.ts';
import ToastHost from '../../social/components/toast-host.component.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import Tooltip from '../../../shared/ui/tooltip.component.ts';
import ThemePicker from '../../../shared/ui/theme-picker.component.ts';
import AdminMore from './admin-more.component.ts';
import AdminOffline from './admin-offline.component.ts';

const LOOK: Record<AdminSection, { icon: IconName; label: MessageKey }> = {
    overview: { icon: 'activity', label: 'admin.section.overview' },
    live: { icon: 'signal', label: 'admin.section.live' },
    people: { icon: 'people', label: 'admin.section.people' },
    support: { icon: 'chats', label: 'support.title' },
    reports: { icon: 'flag', label: 'admin.section.reports' },
    play: { icon: 'games', label: 'admin.section.play' },
    shop: { icon: 'bag', label: 'admin.section.shop' },
    system: { icon: 'bot', label: 'admin.section.system' },
    notice: { icon: 'megaphone', label: 'admin.section.notice' },
    seasons: { icon: 'trophy', label: 'admin.section.seasons' },
    money: { icon: 'coins', label: 'admin.section.money' },
    staff: { icon: 'shield', label: 'admin.section.staff' },
    log: { icon: 'history', label: 'admin.section.log' }
};

const GROUP_WORDS: Record<SectionGroup, MessageKey> = {
    now: 'admin.group.now',
    moderation: 'admin.group.moderation',
    platform: 'admin.group.platform',
    team: 'admin.group.team'
};

export default function AdminShell(props: { children?: MountNode })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const session = useSession();
        const overlay = useOverlay();
        const route = useRoute();
        const reports = useReports();

        useHead({ titleTemplate: `%s · ${ locale.t('admin.title') }` });
        onMount(() => {
            const stops = [useToasts().start(), session.start(), watchSignedOut(), reports.start()];

            return () =>
            {
                for (const stop of [...stops].reverse())
                {
                    try
                    {
                        stop();
                    }
                    catch (error)
                    {
                        reportError(error);
                    }
                }
            };
        });
        const account = createMemo(() => session.account() ?? null);
        const role = createMemo(() => account()?.staff ?? null);
        const handle = createMemo(() => account()?.handle ?? '');
        const ranked = createMemo(() => role() !== null);
        const roleWord = createMemo(() =>
        {
            const roleNow = role();
            return roleNow === null ? '' : locale.t(ROLE_WORDS[roleNow]);
        });
        const here = createMemo(() => route().pathname.split('/')[2] ?? '');
        const itemOf = (section: AdminSection) => ({ section, to: `/admin/${ section }`, icon: LOOK[section].icon, label: locale.t(LOOK[section].label) });
        const sections = createMemo(() => sectionsFor(role()).map(itemOf));
        const groups = createMemo(() => groupsFor(role()).map((group) => ({ id: group.id, label: locale.t(GROUP_WORDS[group.id]), items: group.sections.map(itemOf) })));
        const tabbed = createMemo(() => tabsFor(role()));
        const tabs = createMemo(() => tabbed().tabs.map(itemOf));
        const more = createMemo(() => tabbed().more.map(itemOf));
        const extra = createMemo(() => more().length > 0);
        const elsewhere = createMemo(() => tabbed().more.some((section) => section === here()));
        const columns = createMemo(() => tabs().length + (extra() ? 1 : 0) === 5 ? 'grid-cols-5' : 'grid-cols-4');
        const watching = createMemo(() => may(role(), 'reports'));
        const waiting = createMemo(() => reports.waiting());
        const waitingLabel = createMemo(() => locale.plural('admin.reports.waiting', waiting()));
        createEffect(() => {
            if (here() !== '' && watching())
            {
                untrack(() =>
                {
                    void reports.read();
                });
            }
        });
        const openMore = () =>
        {
            overlay.open(AdminMore, { items: more(), here: here() }, { label: locale.t('admin.more') });
        };

        return h('div', { class: 'contents' },
            h('div',
                {
                    id: 'admin-shell',
                    class: 'min-h-dvh bg-void text-text md:grid md:grid-cols-[4.5rem_minmax(0,1fr)] lg:grid-cols-[15rem_minmax(0,1fr)]',
                    inert: () => overlay.blocking()
                },
                SkipLink({ region: 'admin-main' }),
                h('aside', { class: 'hidden border-e border-line md:block', 'data-side': true },
                    h('div', { class: 'safe-t safe-b sticky top-0 flex h-dvh flex-col bg-void' },
                        h('div', { class: 'flex h-16 shrink-0 items-center gap-3 px-3.5 max-lg:justify-center' },
                            h('span',
                                {
                                    class: 'flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-accent-fill text-accent-ink',
                                    'aria-hidden': 'true'
                                },
                                Icon({ name: 'shield', get size() { return 18; } })
                            ),
                            h('span', { class: 'hidden min-w-0 flex-col lg:flex' },
                                h('span', { class: 'title truncate text-ui-md text-text' },
                                    () => locale.t('admin.title')
                                ),
                                h('span', { class: 'truncate text-ui-xs text-faint' }, () => locale.t('admin.brand'))
                            )
                        ),
                        h('nav',
                            { class: 'min-h-0 flex-1 overflow-y-auto', 'aria-label': () => locale.t('admin.sections') },
                            h('ul', { class: 'flex flex-col items-center gap-1 py-2 lg:hidden', 'data-rail': true },
                                For({
                                    get each() { return sections(); },
                                    key: (item) => item.section,
                                    children: (item) => h('li', { class: 'shrink-0' },
                                        Tooltip({
                                            get label() { return item().label; },
                                            side: 'end',
                                            children: () => Link({
                                                get to() { return item().to; },
                                                get 'aria-label'() { return item().label; },
                                                get 'aria-current'()
                                                {
                                                    return here() === item().section ? 'page' : undefined;
                                                },
                                                class: () => [
                                                    'nav-row border-s-2 border-s-transparent',
                                                    'relative flex h-11 w-11 items-center justify-center rounded-tile text-muted transition-colors duration-150 hover:bg-raised hover:text-text',
                                                    here() === item().section ? 'is-active' : ''
                                                ].join(' '),
                                                children: () => [
                                                    Icon({
                                                        get name() { return item().icon; },
                                                        get size() { return 20; }
                                                    }),
                                                    Badge({
                                                        get count()
                                                        {
                                                            return item().section === 'reports' ? waiting() : 0;
                                                        },
                                                        size: 'sm',
                                                        tone: 'gold',
                                                        anchor: true,
                                                        get label() { return waitingLabel(); }
                                                    })
                                                ]
                                            })
                                        })
                                    )
                                })
                            ),
                            h('div', { class: 'hidden flex-col gap-5 px-3 py-2 lg:flex', 'data-groups': true },
                                For({
                                    get each() { return groups(); },
                                    key: (group) => group.id,
                                    children: (group) => h('div', { class: 'flex flex-col gap-1', 'data-group': () => group().id },
                                        h('p', { class: 'label px-3 text-ui-2xs text-faint' }, () => group().label),
                                        h('ul', { class: 'flex flex-col gap-0.5' },
                                            For({
                                                get each() { return group().items; },
                                                key: (item) => item.section,
                                                children: (item) => h('li', {},
                                                    Link({
                                                        get to() { return item().to; },
                                                        get 'aria-current'()
                                                        {
                                                            return here() === item().section ? 'page' : undefined;
                                                        },
                                                        class: () => [
                                                            'nav-row border-s-2 border-s-transparent',
                                                            'flex h-10 items-center gap-3 rounded-tile px-3 text-ui-base font-semibold text-muted transition-colors duration-150 hover:bg-raised hover:text-text',
                                                            here() === item().section ? 'is-active' : ''
                                                        ].join(' '),
                                                        children: () => [
                                                            Icon({
                                                                get name() { return item().icon; },
                                                                get size() { return 18; }
                                                            }),
                                                            h('span', { class: 'min-w-0 flex-1 truncate' },
                                                                () => item().label
                                                            ),
                                                            Badge({
                                                                get count()
                                                                {
                                                                    return item().section === 'reports' ? waiting() : 0;
                                                                },
                                                                tone: 'gold',
                                                                get label() { return waitingLabel(); }
                                                            })
                                                        ]
                                                    })
                                                )
                                            })
                                        )
                                    )
                                })
                            )
                        ),
                        h('div', { class: 'shrink-0 border-t border-line p-2 lg:p-3', 'data-staff': true },
                            h('div', { class: 'flex flex-col items-center gap-1 lg:hidden' },
                                ThemePicker({ compact: true }),
                                IconButton({
                                    icon: 'back',
                                    get label() { return locale.t('admin.back'); },
                                    variant: 'ghost',
                                    size: 'md',
                                    flip: true,
                                    tipSide: 'end',
                                    to: '/app'
                                })
                            ),
                            h('div', { class: 'hidden flex-col gap-2 lg:flex' },
                                h('div', { class: 'flex min-w-0 items-center gap-2.5 px-1' },
                                    Avatar({ get person() { return account(); }, size: 'sm' }),
                                    h('div', { class: 'flex min-w-0 flex-1 flex-col' },
                                        h('span',
                                            {
                                                class: 'truncate text-ui-sm font-semibold text-text',
                                                dir: 'ltr',
                                                'data-staff-handle': true
                                            },
                                            '@',
                                            () => handle()
                                        ),
                                        Show({
                                            get when() { return ranked(); },
                                            children: () => h('span', { class: 'text-ui-xs text-muted', 'data-staff-role': true },
                                                () => roleWord()
                                            )
                                        })
                                    )
                                ),
                                h('div', { class: 'flex items-center gap-1' },
                                    Link({
                                        to: '/app',
                                        class: 'flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-control px-2 text-ui-sm font-semibold text-muted transition-colors duration-150 hover:bg-raised hover:text-text coarse:min-h-11',
                                        'data-leave': true,
                                        children: () => [
                                            Icon({
                                                name: 'back',
                                                get size() { return 16; },
                                                class: 'icon-flip shrink-0'
                                            }),
                                            h('span', {}, () => locale.t('admin.back'))
                                        ]
                                    }),
                                    ThemePicker({ compact: true })
                                )
                            )
                        )
                    )
                ),
                h('div', { class: 'min-w-0' },
                    h('header',
                        {
                            class: 'safe-t sticky top-0 z-20 border-b border-line bg-void/90 backdrop-blur md:hidden',
                            'data-top': true
                        },
                        h('div', { class: 'flex h-14 items-center gap-1 px-2' },
                            IconButton({
                                icon: 'back',
                                get label() { return locale.t('admin.back'); },
                                variant: 'ghost',
                                size: 'md',
                                flip: true,
                                to: '/app'
                            }),
                            h('span', { class: 'title text-ui-lg text-text' }, () => locale.t('admin.title')),
                            h('div', { class: 'ms-auto flex min-w-0 items-center gap-2 pe-2' },
                                h('span', { class: 'min-w-0 truncate text-ui-sm text-muted', dir: 'ltr' },
                                    '@',
                                    () => handle()
                                ),
                                Show({
                                    get when() { return ranked(); },
                                    children: () => Badge({ get text() { return roleWord(); }, tone: 'accent' })
                                }),
                                ThemePicker({ compact: true })
                            )
                        )
                    ),
                    AdminOffline(),
                    h('main',
                        {
                            id: 'admin-main',
                            class: 'min-w-0 px-4 pb-[calc(var(--nav-room)+1.5rem)] pt-5 focus:outline-none sm:px-6 md:px-8 md:pb-12 md:pt-8'
                        },
                        h('div', { class: 'mx-auto w-full max-w-[80rem]' },
                            ErrorBoundary({
                                fallback: (error, reset) => PageFailed({
                                    get error() { return error; },
                                    get reset() { return reset; },
                                    home: '/admin/overview',
                                    get homeLabel() { return locale.t('admin.home'); }
                                }),
                                children: () => Outlet({ get children() { return props.children; } })
                            })
                        )
                    )
                ),
                h('nav',
                    {
                        class: 'pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pt-2 pb-[calc(env(safe-area-inset-bottom,0px)+0.5rem)] md:hidden',
                        'data-tabs': true,
                        'aria-label': () => locale.t('admin.sections')
                    },
                    h('ul',
                        {
                            class: () => `pointer-events-auto mx-auto grid h-[var(--nav-h)] w-full max-w-[28rem] ${ columns() } rounded-full border border-line/70 bg-void/80 px-1.5 shadow-[var(--shadow-2)] backdrop-blur-xl backdrop-saturate-150`
                        },
                        For({
                            get each() { return tabs(); },
                            key: (item) => item.section,
                            children: (item) => h('li', { class: 'flex min-w-0' },
                                Link({
                                    get to() { return item().to; },
                                    get 'aria-current'() { return here() === item().section ? 'page' : undefined; },
                                    class: 'flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-full text-ui-2xs font-semibold text-muted transition-colors duration-150 aria-[current=page]:text-accent',
                                    children: () => [
                                        h('span', { class: 'relative flex h-6 w-10 items-center justify-center' },
                                            Icon({ get name() { return item().icon; }, get size() { return 22; } }),
                                            h('span', { class: 'absolute -end-0.5 -top-1.5' },
                                                Badge({
                                                    get count() { return item().section === 'reports' ? waiting() : 0; },
                                                    tone: 'gold',
                                                    get label() { return waitingLabel(); }
                                                })
                                            )
                                        ),
                                        h('span', { class: 'max-w-full truncate px-0.5' }, () => item().label)
                                    ]
                                })
                            )
                        }),
                        Show({
                            get when() { return extra(); },
                            children: () => h('li', { class: 'flex min-w-0' },
                                h('button',
                                    {
                                        type: 'button',
                                        'aria-haspopup': 'dialog',
                                        class: 'flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-full text-ui-2xs font-semibold text-muted transition-colors duration-150 data-current:text-accent',
                                        'data-more-tab': true,
                                        'data-current': () => elsewhere() ? '' : undefined,
                                        onClick: openMore
                                    },
                                    h('span', { class: 'flex h-6 w-10 items-center justify-center' },
                                        Icon({ name: 'more', get size() { return 22; } })
                                    ),
                                    h('span', { class: 'max-w-full truncate px-0.5' }, () => locale.t('admin.more'))
                                )
                            )
                        })
                    )
                )
            ),
            OverlayHost(),
            ToastHost()
        );
    });
}
