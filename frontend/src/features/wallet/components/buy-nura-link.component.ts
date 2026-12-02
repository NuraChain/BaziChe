import { h, componentScope } from 'azerothjs';

import { NURA_PURCHASE_URL } from '../data/chain.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

export default function BuyNuraLink()
{
    return componentScope(() =>
    {
        const locale = useLocale();

        return h('a',
            {
                target: '_blank',
                rel: 'noopener noreferrer',
                class: 'inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-control px-1.5 text-ui-sm font-semibold text-accent hover:underline sm:px-3',
                href: NURA_PURCHASE_URL
            },
            () => locale.t('nav.buyNura')
        );
    });
}
