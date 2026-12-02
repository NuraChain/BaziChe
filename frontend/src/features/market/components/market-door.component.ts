import { onCleanup, untrack, createMemo, createEffect, onMount, Show, h, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import { openMarket } from '../lib/market-sheet.ts';
import { nuraOf } from '../../wallet/lib/nura.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useMarkets } from '../stores/markets.store.ts';
import { useRealtime } from '../../../shared/api/realtime.store.ts';
import '../../../locales/market-catalogue.ts';

/**
 * The way to the market on a game the reader watches, beside the dock: drawn only where markets are
 * offered to the reader and the game has one, with how long it takes positions and what is in it.
 */
export default function MarketDoor(props: { match: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const markets = useMarkets();
        const live = useRealtime();

        let release: () => void = () => undefined;

        const two = (value: number) => locale.n(value, { minimumIntegerDigits: 2, useGrouping: false });
        const market = createMemo(() => markets.view());
        const now = createMemo(() => markets.now());
        const shown = createMemo(() => markets.offered() && market() !== null);
        const off = createMemo(() => markets.state()?.open === false);
        const seconds = createMemo(() =>
        {
            const marketNow = market();
            return marketNow === null
                ? 0
                : Math.max(0, Math.ceil((live.toLocal(Date.parse(marketNow.closesAt)) - now()) / 1000));
        });
        const taking = createMemo(() =>
        {
            const marketNow = market();
            return marketNow !== null && marketNow.state === 'open' && seconds() > 0;
        });
        const label = createMemo(() => locale.t(taking() ? 'market.door' : 'market.door.closed'));
        const leftWords = createMemo(() =>
        {
            const secondsNow = seconds();
            return locale.t(
                'market.door.left',
                { time: `${ locale.n(Math.floor(secondsNow / 60)) }:${ two(secondsNow % 60) }` }
            );
        });
        const poolWords = createMemo(() => locale.t('market.pool', { amount: locale.n(nuraOf(market()?.pool ?? '0'), { maximumFractionDigits: 4 }) }));
        createEffect(() => {
            const match = props.match;

            untrack(() =>
            {
                release();
                release = markets.watch(match);
            });
        });
        onCleanup(() => release());
        onMount(() => {
            return markets.listen();
        });

        return [
            Show({
                get when() { return off(); },
                children: () => h('button',
                    {
                        type: 'button',
                        class: 'table-pill flex min-h-11 max-w-[16rem] cursor-pointer items-center gap-2.5 rounded-full border border-line-strong bg-lifted py-1 ps-1 pe-4 text-start',
                        'aria-haspopup': 'dialog',
                        'data-market-door': 'off',
                        onClick: () => void openMarket(props.match)
                    },
                    h('span',
                        { class: 'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-raised text-faint' },
                        Icon({ name: 'trophy', get size() { return 18; } })
                    ),
                    h('span', { class: 'flex min-w-0 flex-col' },
                        h('span', { class: 'truncate text-ui-sm font-semibold text-text' },
                            () => locale.t('market.door')
                        ),
                        h('span', { class: 'truncate text-ui-xs text-gold' }, () => locale.t('off.markets'))
                    )
                )
            }),
            Show({
                get when() { return shown(); },
                children: () => h('button',
                    {
                        type: 'button',
                        class: 'table-pill flex min-h-11 max-w-[16rem] cursor-pointer items-center gap-2.5 rounded-full border border-line-strong bg-lifted py-1 ps-1 pe-4 text-start',
                        'aria-haspopup': 'dialog',
                        'data-market-door': () => taking() ? 'open' : 'closed',
                        onClick: () => void openMarket(props.match)
                    },
                    h('span',
                        {
                            class: 'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold text-bright-ink'
                        },
                        Icon({ name: 'trophy', get size() { return 18; } })
                    ),
                    h('span', { class: 'flex min-w-0 flex-col' },
                        h('span', { class: 'truncate text-ui-sm font-semibold text-text' }, () => label()),
                        h('span', { class: 'facts truncate text-ui-xs text-muted' },
                            Show({
                                get when() { return taking(); },
                                children: () => h('span', { 'data-market-left': true }, () => leftWords())
                            }),
                            h('span', {}, () => poolWords())
                        )
                    )
                )
            })
        ];
    });
}
