import { h, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Panel from '../../../shared/ui/panel.component.ts';

export default function ShopChip(props: { class?: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();

        return Panel({
            to: '/app/shop/collection',
            pad: 'sm',
            get class() { return `flex items-center gap-3 ${ props.class ?? '' }`; },
            children: () => [
                h('span',
                    {
                        class: 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent',
                        'aria-hidden': 'true'
                    },
                    Icon({ name: 'bag', get size() { return 18; } })
                ),
                h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                    h('span', { class: 'text-ui-md font-semibold text-text' }, () => locale.t('me.looks')),
                    h('span', { class: 'text-ui-sm text-muted' }, () => locale.t('me.looksLead'))
                ),
                Icon({ name: 'chevron-right', get size() { return 18; }, class: 'icon-flip shrink-0 text-faint' })
            ]
        });
    });
}
