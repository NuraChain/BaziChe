import BrandLogo from '../../shared/ui/brand-logo.component.ts';
import { Link, useMatch, createMemo, h, For, Show, componentScope } from 'azerothjs';

import Icon from '../../shared/icons/icon.component.ts';
import { routeMeta } from '../../shared/lib/route-meta.ts';
import { useAccount } from '../../features/account/stores/account.store.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import { useRealtime } from '../../shared/api/realtime.store.ts';
import BrandMark from '../../shared/ui/brand-mark.component.ts';
import Avatar from '../../shared/ui/avatar.component.ts';
import Badge from '../../shared/ui/badge.component.ts';
import { useNavCounts } from './nav-counts.ts';
import { RAIL, lit } from './nav-items.ts';

export default function Sidebar()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const account = useAccount();
        const { countOf, labelOf, toneOf } = useNavCounts();
        const live = useRealtime();
        const match = useMatch();
        const tab = createMemo(() => routeMeta(match()).tab);
        const user = createMemo(() => account.user());
        const dot = createMemo(() => user() !== null && live.status() === 'connected' ? 'online' as const : null);
        const status = createMemo(() =>
        {
            const userNow = user();
            return dot() === 'online' ? locale.t('common.online') : userNow === null ? '' : `@${ userNow.handle }`;
        });

        return h('nav',
            {
                class: 'app-chrome safe-t safe-b hidden h-dvh w-[var(--sidebar-w)] flex-col border-e border-line bg-void min-[1024px]:flex',
                'aria-label': () => locale.t('app.nav.primary')
            },
            Link({
                to: '/app',
                class: 'flex h-[var(--topbar-h)] shrink-0 items-center gap-3 px-5',
                get 'aria-label'() { return locale.t('app.nav.home'); },
                children: () => [BrandLogo({ size: 'lg' }), BrandMark({ class: 'truncate text-ui-lg text-text' })]
            }),
            h('ul', { class: 'flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 pt-3' },
                For({
                    get each() { return RAIL; },
                    key: (item) => item.to,
                    children: (item) => h('li', {},
                        Link({
                            get to() { return item().to; },
                            prefetch: 'hover',
                            get 'aria-current'() { return lit(item(), tab()) ? 'page' : undefined; },
                            class: () => [
                                'nav-row border-s-2 border-s-transparent',
                                'flex h-11 items-center gap-3 rounded-tile px-3 text-ui-md font-semibold text-muted transition-colors duration-150 hover:bg-raised hover:text-text',
                                lit(item(), tab()) ? 'is-active' : ''
                            ].join(' '),
                            children: () => [
                                Icon({ get name() { return item().icon; }, get size() { return 20; } }),
                                h('span', { class: 'min-w-0 flex-1 truncate' }, () => locale.t(item().labelKey)),
                                Badge({
                                    get count() { return countOf(item()); },
                                    get tone() { return toneOf(item()); },
                                    get label() { return labelOf(item()); }
                                })
                            ]
                        })
                    )
                })
            ),
            Show({
                get when() { return user() !== null; },
                children: () => Link({
                    to: '/app/me',
                    get 'aria-current'() { return tab() === 'me' ? 'page' : undefined; },
                    class: 'm-3 flex min-h-14 shrink-0 items-center gap-3 rounded-tile border border-line bg-field px-3 py-2 transition-colors hover:border-line-strong hover:bg-raised aria-[current=page]:border-accent/60 aria-[current=page]:bg-raised',
                    children: () => [
                        Avatar({ get person() { return user(); }, size: 'md', get presence() { return dot(); } }),
                        h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                            h('span', { class: 'truncate text-ui-sm font-semibold text-text', dir: 'auto' },
                                () => user()?.displayName ?? ''
                            ),
                            h('span',
                                {
                                    class: () => [
                                        'flex min-w-0 items-center gap-1.5 text-ui-xs',
                                        dot() === 'online' ? 'text-live' : 'text-muted'
                                    ].join(' ')
                                },
                                Show({
                                    get when() { return dot() === 'online'; },
                                    children: () => h('span', { class: 'live-dot h-1.5 w-1.5', 'aria-hidden': 'true' })
                                }),
                                h('span', { class: 'truncate' }, () => status())
                            )
                        ),
                        Icon({
                            name: 'chevron-right',
                            get size() { return 16; },
                            class: 'icon-flip shrink-0 text-faint'
                        })
                    ]
                })
            })
        );
    });
}
