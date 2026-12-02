import { Dynamic, type MountNode, createSignal, h, Show, componentScope } from 'azerothjs';

import BrandLogo from '../../../shared/ui/brand-logo.component.ts';
import BuyNuraLink from '../../wallet/components/buy-nura-link.component.ts';
import BrandMark from '../../../shared/ui/brand-mark.component.ts';
import LanguageSwitch from '../../../shared/ui/language-switch.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { asDynamic } from '../../../shared/lib/dynamic.ts';

interface DrawerProps
{
    open: boolean;
    close: () => void;
}

export default function SiteHeader(props: { cta?: boolean })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const [open, setOpen] = createSignal(false);
        const [loaded, setLoaded] = createSignal(false);
        let Drawer: ((props: DrawerProps) => MountNode) | null = null;

        const drawerProps = () => ({
            open: open(),
            close: () => setOpen.set(false)
        });

        const toggle = () =>
        {
            setOpen.set(!open());
            if (open() && !loaded())
            {
                void import('./site-drawer.component.ts').then((module) =>
                {
                    Drawer = module.default;
                    setLoaded.set(true);
                });
            }
        };

        return h('header',
            {
                class: 'site-header app-chrome fixed inset-x-0 top-0 z-30 safe-t bg-[color-mix(in_srgb,var(--void)_85%,transparent)] [border-block-end:1px_solid_var(--line)] [-webkit-backdrop-filter:blur(12px)] [backdrop-filter:blur(12px)] supports-[animation-timeline:scroll()]:[animation:header-settle_linear_both] supports-[animation-timeline:scroll()]:[animation-timeline:scroll(root)] supports-[animation-timeline:scroll()]:[animation-range:0_120px]'
            },
            h('div', { class: 'page-pad flex h-15 items-center gap-3' },
                h('a',
                    {
                        href: '/',
                        class: 'site-brand flex min-h-11 items-center gap-2.5 rounded-control',
                        'aria-label': () => locale.t('brand.name')
                    },
                    BrandLogo({ size: 'md' }),
                    BrandMark({ class: 'hidden text-ui-lg text-text sm:inline' })
                ),
                h('div', { class: 'ms-auto flex items-center gap-1 sm:gap-2' },
                    BuyNuraLink(),
                    h('div', { class: 'hidden sm:block' }, LanguageSwitch({ class: 'w-40' })),
                    Show({
                        get when() { return props.cta !== false; },
                        children: () => Button({
                            variant: 'primary',
                            size: 'sm',
                            leading: 'wallet',
                            to: '/sign-in',
                            children: () => locale.t('nav.connect')
                        })
                    }),
                    IconButton({
                        icon: 'menu',
                        get label() { return locale.t('nav.menu'); },
                        get expanded() { return open(); },
                        get onClick() { return toggle; }
                    })
                )
            ),
            Show({
                get when() { return loaded(); },
                children: () => Dynamic({ component: () => asDynamic(Drawer!), get props() { return drawerProps; } })
            })
        );
    });
}
