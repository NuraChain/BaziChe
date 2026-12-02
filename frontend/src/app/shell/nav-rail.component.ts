import BrandLogo from '../../shared/ui/brand-logo.component.ts';
import { Link, useMatch, createMemo, h, For, componentScope } from 'azerothjs';

import Icon from '../../shared/icons/icon.component.ts';
import { routeMeta } from '../../shared/lib/route-meta.ts';
import { useAccount } from '../../features/account/stores/account.store.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import { useRealtime } from '../../shared/api/realtime.store.ts';
import Avatar from '../../shared/ui/avatar.component.ts';
import Badge from '../../shared/ui/badge.component.ts';
import Tooltip from '../../shared/ui/tooltip.component.ts';
import { useNavCounts } from './nav-counts.ts';
import { RAIL, lit } from './nav-items.ts';

export default function NavRail()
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

        return h('nav',
            {
                class: 'app-chrome safe-t safe-b hidden h-dvh w-[var(--rail-w)] flex-col items-center border-e border-line bg-void min-[768px]:flex',
                'aria-label': () => locale.t('app.nav.primary')
            },
            h('span', { class: 'flex h-[var(--topbar-h)] w-full shrink-0 items-center justify-center' },
                Link({
                    to: '/app',
                    class: 'flex h-11 w-11 items-center justify-center rounded-control',
                    get 'aria-label'() { return locale.t('app.nav.home'); },
                    children: () => BrandLogo({ size: 'lg' })
                })
            ),
            h('ul', { class: 'flex min-h-0 flex-1 flex-col items-center gap-1 overflow-y-auto pt-3' },
                For({
                    get each() { return RAIL; },
                    key: (item) => item.to,
                    children: (item) => h('li', { class: 'shrink-0' },
                        Tooltip({
                            get label() { return locale.t(item().labelKey); },
                            side: 'end',
                            children: () => Link({
                                get to() { return item().to; },
                                prefetch: 'hover',
                                get 'aria-current'() { return lit(item(), tab()) ? 'page' : undefined; },
                                class: () => [
                                    'nav-row border-s-2 border-s-transparent',
                                    'relative flex h-11 w-11 items-center justify-center rounded-tile text-muted transition-colors duration-150 hover:bg-raised hover:text-text',
                                    lit(item(), tab()) ? 'is-active' : ''
                                ].join(' '),
                                get 'aria-label'() { return locale.t(item().labelKey); },
                                children: () => [
                                    Icon({ get name() { return item().icon; }, get size() { return 20; } }),
                                    Badge({
                                        get count() { return countOf(item()); },
                                        size: 'sm',
                                        get tone() { return toneOf(item()); },
                                        anchor: true,
                                        get label() { return labelOf(item()); }
                                    })
                                ]
                            })
                        })
                    )
                })
            ),
            h('div', { class: 'shrink-0 py-3' },
                Tooltip({
                    get label() { return locale.t('app.nav.profile'); },
                    side: 'end',
                    children: () => Link({
                        to: '/app/me',
                        get 'aria-current'() { return tab() === 'me' ? 'page' : undefined; },
                        class: 'flex h-11 w-11 items-center justify-center rounded-full ring-accent ring-offset-2 ring-offset-void aria-[current=page]:ring-2',
                        get 'aria-label'() { return locale.t('app.nav.profile'); },
                        children: () => Avatar({
                            get person() { return user(); },
                            size: 'sm',
                            get presence()
                            {
                                return user() !== null && live.status() === 'connected' ? 'online' : null;
                            },
                            ringOn: 'void'
                        })
                    })
                })
            )
        );
    });
}
