import { h, componentScope } from 'azerothjs';

import { useLocale } from '../../stores/locale.store.ts';

export default function BrandMark(props: { class?: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();

        const lead = () => locale.t('brand.lead') === '' ? '' : `${ locale.t('brand.lead') } `;
        const trail = () => locale.t('brand.trail') === '' ? '' : ` ${ locale.t('brand.trail') }`;

        return h('span', { class: () => `font-ui font-bold tracking-tight ${ props.class ?? '' }` },
            () => lead(),
            h('span', { class: 'text-accent' }, () => locale.t('brand.accent')),
            () => trail()
        );
    });
}
