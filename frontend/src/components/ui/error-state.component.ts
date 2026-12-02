import { createMemo, Show, h, componentScope } from 'azerothjs';

import Icon from '../../icons/icon.component.ts';
import { whyFailed } from '../../lib/failure.ts';
import { useLocale } from '../../stores/locale.store.ts';
import Button from './button.component.ts';

export default function ErrorState(props: { title?: string; lead?: string; error?: unknown; class?: string; compact?: boolean; onRetry?: () => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const said = createMemo(() => whyFailed(props.error, 'state.errorLead'));
        const lead = createMemo(() =>
        {
            const saidNow = said();
            return saidNow === 'state.errorLead' ? props.lead ?? locale.t(saidNow) : locale.t(saidNow);
        });
        const title = createMemo(() => props.title ?? locale.t('state.errorTitle'));
        const compact = createMemo(() => props.compact === true);
        const retried = createMemo(() => props.onRetry !== undefined);

        return Show({
            get when() { return compact(); },
            fallback: () => h('div',
                {
                    role: 'alert',
                    class: [ 'flex flex-col items-center px-6 py-10 text-center', props.class ?? '' ].filter(Boolean).join(' ')
                },
                h('span',
                    {
                        class: 'mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-danger/15 text-danger',
                        'aria-hidden': 'true'
                    },
                    Icon({ name: 'alert', get size() { return 26; } })
                ),
                h('p', { class: 'title text-ui-xl text-text' }, () => title()),
                h('p', { class: 'mt-1.5 max-w-[34ch] text-ui-base text-muted', 'data-error-lead': true }, () => lead()),
                Show({
                    get when() { return retried(); },
                    children: () => h('div', { class: 'mt-5' },
                        Button({
                            variant: 'secondary',
                            size: 'md',
                            leading: 'refresh',
                            onClick: () => props.onRetry?.(),
                            children: () => locale.t('common.retry')
                        })
                    )
                })
            ),
            children: () => h('div',
                {
                    role: 'alert',
                    'data-compact': true,
                    class: [ 'flex flex-col items-start gap-2 py-2', props.class ?? '' ].filter(Boolean).join(' ')
                },
                h('p', { class: 'flex items-start gap-2 text-ui-sm' },
                    Icon({ name: 'alert', get size() { return 16; }, class: 'mt-0.5 shrink-0 text-danger' }),
                    h('span', { class: 'flex min-w-0 flex-col gap-0.5' },
                        h('span', { class: 'font-semibold text-text' }, () => title()),
                        h('span', { class: 'text-muted', 'data-error-lead': true }, () => lead())
                    )
                ),
                Show({
                    get when() { return retried(); },
                    children: () => Button({
                        variant: 'ghost',
                        size: 'sm',
                        leading: 'refresh',
                        onClick: () => props.onRetry?.(),
                        children: () => locale.t('common.retry')
                    })
                })
            )
        });
    });
}
