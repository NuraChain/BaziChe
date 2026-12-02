import { createSignal, createMemo, createEffect, onMount, Show, h, For, componentScope } from 'azerothjs';

import { claimsOf, handlesOf } from '../lib/market.ts';
import { nuraOf } from '../../wallet/lib/nura.ts';
import { shortAddress } from '../../wallet/lib/wallet.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useMarkets } from '../stores/markets.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useRealtime } from '../../../shared/api/realtime.store.ts';
import FeatureOff from '../../wallet/components/feature-off.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import LoadMore from '../../../shared/ui/load-more.component.ts';
import SectionHeading from '../../../shared/ui/section-heading.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import Spinner from '../../../shared/ui/spinner.component.ts';
import MarketPositionRow from './market-position-row.component.ts';
import '../../../locales/market-catalogue.ts';

/** The games the reader backed while watching them, a page at a time, and the claims their wallets can make now. */
export default function MarketPositions(props: { class?: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const markets = useMarkets();
        const people = usePeople();
        const live = useRealtime();
        const [paging, setPaging] = createSignal(false);
        const [pageFailed, setPageFailed] = createSignal(false);
        const figure = (wei: bigint) => locale.n(nuraOf(wei), { maximumFractionDigits: 4 });
        const open = createMemo(() => markets.state()?.open === true);
        const off = createMemo(() => markets.state()?.open === false);
        const now = createMemo(() => markets.now());
        const rows = createMemo(() => markets.positions());
        const awaited = createMemo(() => markets.positionsLoading() && rows().length === 0);
        const refused = createMemo(() => markets.positionsFailed());
        const bare = createMemo(() => !markets.positionsLoading() && !refused() && rows().length === 0);
        const listed = createMemo(() => rows().length > 0);
        const more = createMemo(() => markets.hasOlder());
        const claims = createMemo(() => claimsOf(rows(), (serverAt) => live.toLocal(serverAt) <= now()));
        const several = createMemo(() => claims().length > 1);
        const claiming = createMemo(() => markets.claiming());
        const working = createMemo(() =>
        {
            const claimingNow = claiming();
            return claimingNow !== null && (claimingNow.step === 'preparing' || claimingNow.step === 'wallet' || claimingNow.step === 'chain');
        });
        const claimable = createMemo(() => claims().length > 0 && !working());
        const done = createMemo(() =>
        {
            const claimingNow = claiming();
            return claimingNow !== null && claimingNow.step === 'done';
        });
        const failed = createMemo(() =>
        {
            const claimingNow = claiming();
            return claimingNow !== null && claimingNow.step === 'failed';
        });
        const stepWords = createMemo(() =>
        {
            const claimingNow = claiming();
            return locale.t(
                claimingNow?.step === 'chain'
                    ? 'market.step.chain'
                    : claimingNow?.step === 'wallet' ? 'market.claim.wallet' : 'market.step.preparing'
            );
        });
        const paid = createMemo(() => claiming()?.paid ?? null);
        const doneWords = createMemo(() =>
        {
            const paidNow = paid();
            return paidNow === null
                ? locale.t('market.result.claimedNothing')
                : locale.t('market.claim.done', { amount: figure(BigInt(paidNow)) });
        });
        const failWords = createMemo(() => locale.t(claiming()?.said ?? 'common.actionFailed'));
        createEffect(() => {
            if (open())
            {
                markets.wantPositions();
            }
        });
        createEffect(() => {
            const handles = rows().flatMap((one) => handlesOf(one.choice));

            if (handles.length > 0)
            {
                void people.want(handles);
            }
        });
        onMount(() => {
            const unlisten = markets.listen();

            return () =>
            {
                unlisten();
                markets.forget();
            };
        });
        const older = async () =>
        {
            if (paging())
            {
                return;
            }

            setPaging.set(true);
            setPageFailed.set(false);

            try
            {
                await markets.older();
            }
            catch
            {
                setPageFailed.set(true);
            }
            finally
            {
                setPaging.set(false);
            }
        };

        const claimWords = (total: bigint, address: string) => (several()
            ? locale.t('market.claimTo', { amount: figure(total), address: shortAddress(address) })
            : locale.t('market.claim', { amount: figure(total) }));

        return Show({
            get when() { return open(); },
            fallback: () => Show({
                get when() { return off(); },
                children: () => FeatureOff({ feature: 'markets', get class() { return props.class; } })
            }),
            children: () => h('section',
                {
                    'aria-labelledby': 'markets-title',
                    'data-markets': true,
                    class: () => [ 'flex flex-col gap-3', props.class ?? '' ].join(' ')
                },
                SectionHeading({ id: 'markets-title', get title() { return locale.t('market.list.title'); } }),
                h('p', { class: '-mt-2 text-ui-sm text-muted' }, () => locale.t('market.list.lead')),
                Show({
                    get when() { return claimable(); },
                    children: () => For({
                        get each() { return claims(); },
                        key: (one) => one.address,
                        children: (one) => h('div', { 'data-claim': () => one().address },
                            Button({
                                variant: 'primary',
                                block: true,
                                leading: 'coins',
                                onClick: () => void markets.claim(one().ids),
                                children: () =>
                                {
                                    const oneNow = one();
                                    return claimWords(oneNow.total, oneNow.address);
                                }
                            })
                        )
                    })
                }),
                Show({
                    get when() { return working(); },
                    children: () => h('div',
                        {
                            role: 'status',
                            class: 'flex items-start gap-3 rounded-tile border border-line bg-sunk p-3',
                            'data-claim-step': () => claiming()?.step ?? ''
                        },
                        Spinner({ get size() { return 16; } }),
                        h('p', { class: 'text-ui-sm text-text' }, () => stepWords())
                    )
                }),
                Show({
                    get when() { return done(); },
                    children: () => h('p',
                        {
                            role: 'status',
                            class: 'rounded-tile border border-live/40 bg-live/10 p-3 text-ui-sm font-semibold text-text',
                            'data-claim-step': 'done'
                        },
                        () => doneWords()
                    )
                }),
                Show({
                    get when() { return failed(); },
                    children: () => h('p',
                        {
                            role: 'alert',
                            class: 'rounded-tile border border-gold/40 bg-gold/10 p-3 text-ui-sm text-text',
                            'data-claim-step': 'failed'
                        },
                        () => failWords()
                    )
                }),
                Show({
                    get when() { return awaited(); },
                    children: () => Skeleton({ get lines() { return 3; }, class: 'rounded-panel border border-line bg-field p-4' })
                }),
                Show({
                    get when() { return refused(); },
                    children: () => ErrorState({
                        get error() { return markets.positionsError(); },
                        get title() { return locale.t('market.list.failed'); },
                        onRetry: () => markets.again()
                    })
                }),
                Show({
                    get when() { return bare(); },
                    children: () => EmptyState({
                        icon: 'trophy',
                        get title() { return locale.t('market.list.empty'); },
                        get lead() { return locale.t('market.list.emptyLead'); },
                        get action() { return locale.t('market.list.watch'); },
                        to: '/app/watch',
                        class: 'py-8'
                    })
                }),
                Show({
                    get when() { return listed(); },
                    children: () => h('ul',
                        {
                            class: 'divide-y divide-line rounded-panel border border-line bg-field',
                            'aria-labelledby': 'markets-title'
                        },
                        For({
                            get each() { return rows(); },
                            key: (one) => one.id,
                            children: (one) => h('li', {},
                                MarketPositionRow({
                                    get position() { return one(); },
                                    game: true,
                                    get now() { return now(); }
                                })
                            )
                        })
                    )
                }),
                Show({
                    get when() { return pageFailed(); },
                    children: () => h('p', { class: 'text-center text-ui-xs text-danger', role: 'alert' },
                        () => locale.t('market.list.failed')
                    )
                }),
                Show({
                    get when() { return more(); },
                    children: () => LoadMore({
                        get label() { return locale.t('market.list.more'); },
                        get loading() { return paging(); },
                        onMore: () => void older()
                    })
                })
            )
        });
    });
}
