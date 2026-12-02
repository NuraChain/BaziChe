import { createMemo, onMount, h, Show, componentScope } from 'azerothjs';

import BrandLogo from '../../shared/ui/brand-logo.component.ts';
import BrandMark from '../../shared/ui/brand-mark.component.ts';
import Button from '../../shared/ui/button.component.ts';
import Icon from '../../shared/icons/icon.component.ts';
import { reloadPage } from '../../shared/lib/chunks.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';

export default function ErrorPage(props: { reset: () => void; error?: unknown })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const detail = createMemo(() => ((): string =>
        {
            const error = props.error;
            if (error === undefined || error === null)
            {
                return '';
            }
            return error instanceof Error ? `${ error.name }: ${ error.message }` : String(error);
        })());
        const again = async () =>
        {
            if (!await reloadPage())
            {
                props.reset();
            }
        };
        onMount(() => {
            if (props.error !== undefined && props.error !== null)
            {
                console.error('[nura] a page threw and the error boundary caught it', props.error);
            }
        });

        return h('main', { class: 'flex min-h-dvh items-center justify-center bg-void px-4 py-10' },
            h('section',
                {
                    class: 'hero-surface w-full max-w-[30rem] rounded-hero p-7 text-center sm:p-9',
                    'aria-labelledby': 'error-title'
                },
                h('a', { href: '/', class: 'mx-auto mb-8 flex w-max items-center gap-2.5' },
                    BrandLogo({ size: 'lg' }),
                    BrandMark({ class: 'text-ui-lg text-text' })
                ),
                h('span',
                    {
                        class: 'mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-danger/30 bg-danger/12 text-danger'
                    },
                    Icon({ name: 'alert', get size() { return 28; } })
                ),
                h('h1', { id: 'error-title', class: 'title mt-5 text-ui-3xl' }, () => locale.t('error.title')),
                h('p', { class: 'mx-auto mt-2 max-w-[36ch] text-ui-md text-muted' }, () => locale.t('error.lead')),
                Show({
                    get when() { return import.meta.env.DEV && detail() !== ''; },
                    children: () => h('pre',
                        {
                            class: 'mt-5 max-w-full overflow-x-auto rounded-tile border border-danger/40 bg-danger/10 px-3 py-2 text-start text-ui-xs text-danger'
                        },
                        () => detail()
                    )
                }),
                h('div', { class: 'mt-7 flex justify-center' },
                    Button({
                        variant: 'primary',
                        size: 'lg',
                        leading: 'refresh',
                        onClick: () => void again(),
                        children: () => locale.t('error.cta')
                    })
                )
            )
        );
    });
}
