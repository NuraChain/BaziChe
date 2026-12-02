import { h, componentScope } from 'azerothjs';

import { useLocale } from '../../../shared/i18n/locale.store.ts';

/** One move as a score sheet in figurine notation writes it, and as a screen reader says it whole ("7. Nd5#"). */
export default function ChessSan(props: { lead?: string; head: string; promo?: string; tail: string; n: number; white: boolean; san: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();

        return h('span', { class: 'contents' },
            h('span', { class: 'flex items-center', 'aria-hidden': 'true' },
                h('i', { class: 'chess-figure', 'data-piece': () => props.lead }),
                h('span', {}, () => props.head),
                h('i', { class: 'chess-figure', 'data-piece': () => props.promo }),
                h('span', {}, () => props.tail)
            ),
            h('span', { class: 'sr-only' }, () => `${ locale.n(props.n) }${ props.white ? '.' : '...' } ${ props.san }`)
        );
    });
}
