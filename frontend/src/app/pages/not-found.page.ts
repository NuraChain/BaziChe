import { createMemo, Show, h, componentScope } from 'azerothjs';

import BrandLogo from '../../shared/ui/brand-logo.component.ts';
import BrandMark from '../../shared/ui/brand-mark.component.ts';
import Button from '../../shared/ui/button.component.ts';
import Spinner from '../../shared/ui/spinner.component.ts';
import Icon from '../../shared/icons/icon.component.ts';
import { heldUp } from '../../shared/lib/held-up.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';

export default function NotFoundPage(props: { holding?: boolean })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const waiting = createMemo(() => props.holding === true && heldUp());
        const titled = createMemo(() => waiting() ? 'held-title' : 'missing-title');

        return Show({
            get when() { return waiting() || props.holding !== true; },
            children: () => h('main', { class: 'flex min-h-dvh items-center justify-center bg-void px-4 py-10' },
                h('section',
                    {
                        class: 'hero-surface w-full max-w-[30rem] rounded-hero p-7 text-center sm:p-9',
                        role: () => waiting() ? 'status' : undefined,
                        'aria-labelledby': () => titled()
                    },
                    h('a', { href: '/', class: 'mx-auto mb-8 flex w-max items-center gap-2.5' },
                        BrandLogo({ size: 'lg' }),
                        BrandMark({ class: 'text-ui-lg text-text' })
                    ),
                    h('span',
                        {
                            class: 'mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-accent/30 bg-accent/12 text-accent'
                        },
                        Show({
                            get when() { return waiting(); },
                            fallback: () => Icon({ name: 'discover', get size() { return 28; } }),
                            children: () => Spinner({ get size() { return 28; } })
                        })
                    ),
                    h('h1', { class: 'title mt-5 text-ui-3xl', id: () => titled() },
                        () => locale.t(waiting() ? 'held.title' : 'notFound.title')
                    ),
                    h('p', { class: 'mx-auto mt-2 max-w-[36ch] text-ui-md text-muted' },
                        () => locale.t(waiting() ? 'held.lead' : 'notFound.lead')
                    ),
                    Show({
                        get when() { return !waiting(); },
                        children: () => h('div', { class: 'mt-7 flex justify-center' },
                            h('span', { class: 'glow-cta flex rounded-control' },
                                Button({
                                    href: '/',
                                    variant: 'primary',
                                    size: 'lg',
                                    icon: 'forward',
                                    children: () => locale.t('notFound.cta')
                                })
                            )
                        )
                    })
                )
            )
        });
    });
}
