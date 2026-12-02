import { createMemo, h, Show, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import { nuraOf } from '../../wallet/lib/nura.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

export interface OutcomeShown
{
    index: number;
    name: string;

    /** Wei the chain holds on it. */
    pool: string;

    /** Its share of the whole pool, from nought to one. */
    share: number;
    won: boolean;
}

/** One outcome of a market: who it is, what the chain holds on it, and the press that picks it. */
export default function MarketOutcome(props: { outcome: OutcomeShown; picked: boolean; open: boolean; onPick: (index: number) => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const name = createMemo(() => props.outcome.name);
        const poolWords = createMemo(() => locale.t('market.pool', { amount: locale.n(nuraOf(props.outcome.pool), { maximumFractionDigits: 4 }) }));
        const shareWords = createMemo(() => locale.t('market.share', { percent: locale.n(props.outcome.share, { style: 'percent', maximumFractionDigits: 0 }) }));
        const width = createMemo(() => `${ Math.round(props.outcome.share * 1000) / 10 }%`);
        const won = createMemo(() => props.outcome.won);
        const picked = createMemo(() => props.picked);
        const wonWords = createMemo(() => locale.t('market.won'));

        return h('button',
            {
                type: 'button',
                role: 'radio',
                'aria-checked': () => picked(),
                disabled: () => !props.open,
                class: () => [
                    'relative flex min-h-14 w-full items-center gap-3 overflow-hidden rounded-tile border px-3 py-2 text-start transition-colors',
                    picked()
                        ? 'border-accent bg-accent-fill/15'
                        : won() ? 'border-live/50 bg-live/10' : 'border-line bg-field',
                    props.open ? 'cursor-pointer hover:bg-raised' : 'cursor-default'
                ].join(' '),
                'data-outcome': () => props.outcome.index,
                onClick: () => props.onPick(props.outcome.index)
            },
            h('span',
                {
                    'aria-hidden': 'true',
                    class: 'pointer-events-none absolute inset-y-0 start-0 bg-accent/10',
                    style: () => `width: ${ width() }`
                }
            ),
            h('span', { class: 'relative flex min-w-0 flex-1 flex-col' },
                h('span', { class: 'truncate text-ui-md font-semibold text-text', dir: 'auto' }, () => name()),
                h('span', { class: 'facts text-ui-xs text-muted' },
                    h('span', {}, () => poolWords()),
                    h('span', {}, () => shareWords())
                )
            ),
            Show({
                get when() { return won(); },
                children: () => h('span', { class: 'relative flex items-center gap-1 text-ui-xs font-semibold text-live' },
                    Icon({ name: 'trophy', get size() { return 14; } }),
                    () => wonWords()
                )
            }),
            Show({
                get when() { return picked(); },
                children: () => Icon({ name: 'check-circle', get size() { return 18; }, class: 'relative shrink-0 text-accent' })
            })
        );
    });
}
