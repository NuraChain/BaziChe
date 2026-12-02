import { Show, h, componentScope } from 'azerothjs';

import { useLocale } from '../../../shared/i18n/locale.store.ts';

export default function AiBadge(props: { ai?: boolean })
{
    return componentScope(() =>
    {
        const locale = useLocale();

        return Show({
            get when() { return props.ai === true; },
            children: () => h('span',
                {
                    'data-ai-player': true,
                    class: 'inline-flex shrink-0 items-center rounded-control bg-accent-fill px-1 text-ui-2xs font-semibold text-accent-ink',
                    title: () => locale.t('play.ai.player'),
                    'aria-label': () => locale.t('play.ai.player')
                },
                h('span', { class: 'ai-badge-label' }, () => locale.t('play.ai.badge')),
                h('span', { class: 'ai-badge-short hidden', 'aria-hidden': 'true' }, 'AI')
            )
        });
    });
}
