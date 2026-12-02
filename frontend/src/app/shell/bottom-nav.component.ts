import { Link, useMatch, useNavigate, createMemo, h, For, componentScope } from 'azerothjs';

import Icon from '../../shared/icons/icon.component.ts';
import { haptic } from '../../shared/lib/haptics.ts';
import { routeMeta } from '../../shared/lib/route-meta.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import Badge from '../../shared/ui/badge.component.ts';
import { useNavCounts } from './nav-counts.ts';
import { NAV, lit } from './nav-items.ts';
import type { NavItem } from './nav-items.ts';

export default function BottomNav()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const { countOf, labelOf, toneOf } = useNavCounts();
        const match = useMatch();
        const { navigate } = useNavigate();
        const tab = createMemo(() => routeMeta(match()).tab);
        const press = (item: NavItem): ((event: MouseEvent) => void) =>
        {
            return (event: MouseEvent) =>
            {
                haptic('select');

                const meta = routeMeta(match());

                if (!lit(item, meta.tab))
                {
                    return;
                }

                event.preventDefault();

                if (meta.tab !== item.tab || meta.parent !== undefined)
                {
                    void navigate(item.to);
                    return;
                }

                document.querySelector('.page')?.scrollTo({ top: 0, behavior: 'smooth' });
            };
        };

        return h('nav',
            {
                'data-island': true,
                class: 'pointer-events-none absolute inset-x-0 bottom-0 z-nav px-3 pt-2 pb-[calc(env(safe-area-inset-bottom,0px)+0.5rem)]',
                'aria-label': () => locale.t('app.nav.primary')
            },
            h('ul',
                {
                    class: 'mx-auto grid h-[var(--nav-h)] w-full max-w-[28rem] grid-cols-5 pointer-events-auto rounded-full border border-line/70 bg-void/35 px-1.5 shadow-[var(--shadow-2)] backdrop-blur-xl backdrop-saturate-150'
                },
                For({
                    get each() { return NAV; },
                    key: (item) => item.tab,
                    children: (item) => h('li', { class: 'flex' },
                        Link({
                            get to() { return item().to; },
                            prefetch: 'hover',
                            get onClick() { return press(item()); },
                            get 'aria-current'() { return lit(item(), tab()) ? 'page' : undefined; },
                            class: () => [
                                '[&.is-active]:text-accent flex flex-1 flex-col items-center justify-center gap-1 rounded-full text-ui-2xs font-semibold text-muted transition-colors duration-150',
                                lit(item(), tab()) ? 'is-active' : ''
                            ].join(' '),
                            children: () => [
                                h('span', { class: 'nav-pill relative flex h-6 w-10 items-center justify-center' },
                                    Icon({ get name() { return item().icon; }, get size() { return 22; } }),
                                    h('span', { class: 'absolute -end-0.5 -top-1.5' },
                                        Badge({
                                            get count() { return countOf(item()); },
                                            get tone() { return toneOf(item()); },
                                            get label() { return labelOf(item()); }
                                        })
                                    )
                                ),
                                h('span', {}, () => locale.t(item().labelKey))
                            ]
                        })
                    )
                })
            )
        );
    });
}
