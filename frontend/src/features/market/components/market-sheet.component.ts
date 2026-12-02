import { Link, onCleanup, untrack, createSignal, createMemo, createEffect, onMount, h, Show, For, componentScope } from 'azerothjs';

import { NURA_CHAIN } from '../../wallet/data/chain.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { describedBy, focusFirstInvalid } from '../../../shared/lib/form.ts';
import { choiceName, claimsOf, estimateOf, handlesOf, shareOf } from '../lib/market.ts';
import { amountOf, explorerTx, nuraOf } from '../../wallet/lib/nura.ts';
import { shortAddress } from '../../wallet/lib/wallet.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useMarkets } from '../stores/markets.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useRealtime } from '../../../shared/api/realtime.store.ts';
import FeatureOff from '../../wallet/components/feature-off.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import Input from '../../../shared/ui/input.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import Spinner from '../../../shared/ui/spinner.component.ts';
import MarketOutcome, { type OutcomeShown } from './market-outcome.component.ts';
import MarketPositionRow from './market-position-row.component.ts';
import '../../../locales/market-catalogue.ts';

const STATE_WORDS: Partial<Record<string, MessageKey>> = {
    closing: 'market.state.closing',
    refunded: 'market.state.refunded',
    cancelled: 'market.state.cancelled',
    expired: 'market.state.expired',
    empty: 'market.state.empty'
};

/**
 * The market on a game the reader watches: who it may go to and what the chain holds on each, a
 * position placed from the reader's own wallet into `ArcadeMarkets`, and what theirs came to.
 *
 * An amount typed is questioned once the reader leaves the box with something in it, or presses
 * to back an outcome, never at each keystroke on its way to being right.
 */
export default function MarketSheet(props: OverlayProps & { match: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const markets = useMarkets();
        const people = usePeople();
        const live = useRealtime();
        const [picked, setPicked] = createSignal(-1);
        const [chosen, setChosen] = createSignal('');
        const [typed, setTyped] = createSignal('');
        const [typing, setTyping] = createSignal(false);
        const [left, setLeft] = createSignal(false);
        const [tried, setTried] = createSignal(false);
        let sheet: HTMLElement | null = null;

        const figure = (wei: string | bigint) => locale.n(nuraOf(wei), { maximumFractionDigits: 4 });

        const two = (value: number) => locale.n(value, { minimumIntegerDigits: 2, useGrouping: false });

        const named = (handle: string) => people.byHandle(handle);
        const market = createMemo(() => markets.view());
        const now = createMemo(() => markets.now());
        const known = createMemo(() => market() !== null);
        const awaited = createMemo(() => market() === null && markets.viewLoading());
        const off = createMemo(() => markets.state()?.open === false);
        const missing = createMemo(() => market() === null && !markets.viewLoading() && !off());
        const held = createMemo(() => markets.state());
        const terms = createMemo(() =>
        {
            const heldNow = held();
            return heldNow !== null && heldNow.open ? heldNow : null;
        });
        const may = createMemo(() => terms()?.may ?? null);
        const presets = createMemo(() => terms()?.presets ?? []);
        const least = createMemo(() => terms()?.least ?? '0');
        const most = createMemo(() => terms()?.most ?? '0');
        const closesAt = createMemo(() =>
        {
            const marketNow = market();
            return marketNow === null ? 0 : live.toLocal(Date.parse(marketNow.closesAt));
        });
        const seconds = createMemo(() => Math.max(0, Math.ceil((closesAt() - now()) / 1000)));
        const taking = createMemo(() =>
        {
            const marketNow = market();
            return marketNow !== null && marketNow.state === 'open' && seconds() > 0;
        });
        const clock = createMemo(() =>
        {
            const secondsNow = seconds();
            return `${ locale.n(Math.floor(secondsNow / 60)) }:${ two(secondsNow % 60) }`;
        });
        const outcomes = createMemo(() => (market()?.outcomes ?? []).map((one, index): OutcomeShown => { const marketNow = market(); return ({
            index,
            name: choiceName(one.choice, locale.t, named, true),
            pool: one.pool,
            share: shareOf(one.pool, marketNow!.pool),
            won: marketNow!.state === 'settled' && marketNow!.outcome === index
        }); }));
        const whenWords = createMemo(() => (() =>
        {
            if (market() === null)
            {
                return '';
            }

            if (taking())
            {
                return locale.t('market.closesIn', { time: clock() });
            }

            if (market()!.state === 'settled' && market()!.outcome !== undefined)
            {
                return locale.t('market.state.settled', { name: choiceName(market()!.outcomes[market()!.outcome!].choice, locale.t, named, false) });
            }

            const word = STATE_WORDS[market()!.state];

            return word === undefined ? locale.t('market.closed') : locale.t(word);
        })());
        const poolWords = createMemo(() => locale.t('market.pool', { amount: figure(market()?.pool ?? '0') }));
        const bettorsWords = createMemo(() =>
        {
            const marketNow = market();
            return locale.plural(
                'market.bettors',
                marketNow?.bettors ?? 0,
                { count: locale.n(marketNow?.bettors ?? 0) }
            );
        });
        const feeWords = createMemo(() => { const marketNow = market(); return (marketNow?.feeBps ?? 0) === 0
            ? locale.t('market.fee.none')
            : locale.t('market.fee.some', { percent: locale.n((marketNow?.feeBps ?? 0) / 10_000, { style: 'percent', maximumFractionDigits: 2 }) }); });
        const pickedName = createMemo(() => { const pickedNow = picked(); const marketNow = market(); return pickedNow < 0 || marketNow === null || marketNow.outcomes[pickedNow] === undefined
            ? ''
            : choiceName(marketNow.outcomes[pickedNow].choice, locale.t, named, false); });
        const written = createMemo(() => typing() ? amountOf(typed(), least(), most()) : null);
        const amount = createMemo(() => typing() ? written() ?? '' : chosen());
        const ready = createMemo(() => amount() !== '' && picked() >= 0);
        const badTyping = createMemo(() => typing() && written() === null && (tried() || (left() && typed().trim() !== '')));
        const placing = createMemo(() => markets.placing());
        const mine = createMemo(() =>
        {
            const placingNow = placing();
            const marketNow = market();
            return placingNow !== null && marketNow !== null && placingNow.market === marketNow.id;
        });
        const step = createMemo(() => mine() ? placing()!.step : null);
        const working = createMemo(() =>
        {
            const stepNow = step();
            return stepNow === 'preparing' || stepNow === 'wallet' || stepNow === 'chain';
        });
        const finished = createMemo(() => step() === 'done');
        const failed = createMemo(() => step() === 'failed');
        const elsewhere = createMemo(() =>
        {
            const placingNow = placing();
            return placingNow !== null && !mine() && (placingNow.step === 'preparing' || placingNow.step === 'wallet' || placingNow.step === 'chain');
        });
        const shownAmount = createMemo(() => mine() ? placing()!.amount : amount());
        const shownName = createMemo(() => { const marketNow = market(); const placingNow = placing(); return mine() && marketNow !== null && marketNow.outcomes[placingNow!.outcome] !== undefined
            ? choiceName(marketNow.outcomes[placingNow!.outcome].choice, locale.t, named, false)
            : pickedName(); });
        const stepWords = createMemo(() => { const stepNow = step(); return stepNow === 'wallet'
            ? locale.t('market.step.wallet', { amount: figure(shownAmount()), address: shortAddress(placing()?.from ?? '') })
            : locale.t(stepNow === 'chain' ? 'market.step.chain' : 'market.step.preparing'); });
        const link = createMemo(() =>
        {
            const placingNow = placing();
            return !mine() || placingNow!.hash === null || placingNow!.chainId === null
                ? null
                : explorerTx(placingNow!.chainId, placingNow!.hash);
        });
        const linked = createMemo(() => link() !== null);
        const doneWords = createMemo(() => locale.t('market.step.done', { name: shownName(), amount: figure(shownAmount()) }));
        const short = createMemo(() =>
        {
            const placingNow = placing();
            return failed() && placingNow!.said === 'market.refused.market-funds' && placingNow!.held !== null;
        });
        const shortWords = createMemo(() => locale.t('market.short', { held: figure(placing()?.held ?? '0'), amount: figure(shownAmount()) }));
        const plainFail = createMemo(() => failed() && !short());
        const failWords = createMemo(() => { const termsNow = terms(); return locale.t(placing()?.said ?? 'common.actionFailed', {
            least: figure(least()),
            most: figure(most()),
            bettor: figure(termsNow?.perBettor ?? '0'),
            day: figure(termsNow?.perDay ?? '0')
        }); });
        const disclosing = createMemo(() => taking() && may() === 'market-disclosure');
        const needsTerms = createMemo(() => taking() && may() === 'market-terms');
        const resting = createMemo(() => taking() && may() === 'market-break');
        const choosing = createMemo(() => taking() && may() === 'yes' && !working() && !finished() && !elsewhere());
        const open = createMemo(() => choosing());
        const unpicked = createMemo(() => picked() < 0);
        const placeWords = createMemo(() => { const pickedNameNow = pickedName(); return ready()
            ? locale.t('market.place', { name: pickedNameNow, amount: figure(amount()) })
            : unpicked() ? locale.t('market.pick') : locale.t('market.placeSome', { name: pickedNameNow }); });
        const estimate = createMemo(() => { const marketNow = market(); const pickedNow = picked(); return ready() && marketNow !== null && marketNow.outcomes[pickedNow] !== undefined
            ? estimateOf(marketNow.pool, marketNow.outcomes[pickedNow].pool, amount(), marketNow.feeBps)
            : null; });
        const estimated = createMemo(() => estimate() !== null);
        const estimateWords = createMemo(() => locale.t('market.estimate', { name: pickedName(), amount: figure(estimate() ?? 0n) }));
        const rangeWords = createMemo(() => locale.t('market.otherHint', { least: figure(least()), most: figure(most()) }));
        const badWords = createMemo(() => locale.t('market.otherBad', { least: figure(least()), most: figure(most()) }));
        const yours = createMemo(() => market()?.mine ?? []);
        const holding = createMemo(() => yours().length > 0);
        const claims = createMemo(() => claimsOf(yours(), (serverAt) => live.toLocal(serverAt) <= now()));
        const claiming = createMemo(() => markets.claiming());
        const claimWorking = createMemo(() =>
        {
            const claimingNow = claiming();
            return claimingNow !== null && (claimingNow.step === 'preparing' || claimingNow.step === 'wallet' || claimingNow.step === 'chain');
        });
        const claimDone = createMemo(() =>
        {
            const claimingNow = claiming();
            return claimingNow !== null && claimingNow.step === 'done';
        });
        const claimFailed = createMemo(() =>
        {
            const claimingNow = claiming();
            return claimingNow !== null && claimingNow.step === 'failed';
        });
        const claimable = createMemo(() => claims().length > 0 && !claimWorking());
        const claimStepWords = createMemo(() =>
        {
            const claimingNow = claiming();
            return locale.t(
                claimingNow?.step === 'chain'
                    ? 'market.step.chain'
                    : claimingNow?.step === 'wallet' ? 'market.claim.wallet' : 'market.step.preparing'
            );
        });
        const claimPaid = createMemo(() => claiming()?.paid ?? null);
        const claimDoneWords = createMemo(() =>
        {
            const claimPaidNow = claimPaid();
            return claimPaidNow === null
                ? locale.t('market.result.claimedNothing')
                : locale.t('market.claim.done', { amount: figure(claimPaidNow) });
        });
        const claimFailWords = createMemo(() => locale.t(claiming()?.said ?? 'common.actionFailed'));
        const several = createMemo(() => claims().length > 1);
        let release: () => void = () => undefined;
        createEffect(() => {
            const match = props.match;

            untrack(() =>
            {
                release();
                release = markets.watch(match);
            });
        });
        onCleanup(() => release());
        createEffect(() => {
            const handles = (market()?.outcomes ?? []).flatMap((one) => handlesOf(one.choice));

            if (handles.length > 0)
            {
                void people.want(handles);
            }
        });
        onMount(() => {
            const unlisten = markets.listen();
            const offered = untrack(() => presets());

            if (offered.length > 1)
            {
                setChosen.set(offered[1]);
            }

            return () =>
            {
                unlisten();
                markets.forget();
            };
        });
        const pickAmount = (wei: string) =>
        {
            setTyping.set(false);
            setChosen.set(wei);
        };

        const place = () =>
        {
            if (working() || market() === null || unpicked())
            {
                return;
            }

            if (!ready())
            {
                setTried.set(true);
                focusFirstInvalid(sheet);
                return;
            }

            void markets.place(market()!.id, picked(), amount());
        };

        const claim = (ids: readonly string[]) =>
        {
            if (claimWorking())
            {
                return;
            }

            void markets.claim(ids);
        };

        const claimWords = (total: bigint, address: string) => (several()
            ? locale.t('market.claimTo', { amount: figure(total), address: shortAddress(address) })
            : locale.t('market.claim', { amount: figure(total) }));

        return h('div',
            { class: 'flex flex-col gap-4 p-4', 'data-market': true, ref: (element: HTMLDivElement) => sheet = element },
            h('header', { class: 'flex items-start gap-3' },
                h('span',
                    { class: 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold' },
                    Icon({ name: 'trophy', get size() { return 20; } })
                ),
                h('span', { class: 'flex min-w-0 flex-1 flex-col gap-0.5' },
                    h('span', { class: 'text-ui-lg font-semibold text-text' }, () => locale.t('market.title')),
                    h('span', { class: 'text-ui-xs text-muted', role: 'status', 'data-market-when': true },
                        () => whenWords()
                    )
                ),
                IconButton({
                    icon: 'close',
                    get label() { return locale.t('common.close'); },
                    variant: 'ghost',
                    onClick: () => props.close()
                })
            ),
            Show({
                get when() { return awaited(); },
                children: () => Skeleton({ get lines() { return 3; }, class: 'rounded-panel border border-line bg-field p-4' })
            }),
            Show({ get when() { return off(); }, children: () => FeatureOff({ feature: 'markets' }) }),
            Show({
                get when() { return missing(); },
                children: () => h('p', { class: 'rounded-tile border border-line bg-sunk p-3 text-ui-sm text-muted' },
                    () => locale.t('market.refused.market-missing')
                )
            }),
            Show({
                get when() { return known(); },
                children: () => [
                    Show({
                        get when() { return taking(); },
                        children: () => h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('market.lead'))
                    }),
                    h('div',
                        {
                            role: 'radiogroup',
                            class: 'flex flex-col gap-2',
                            'data-outcomes': true,
                            'aria-label': () => locale.t('market.pick')
                        },
                        For({
                            get each() { return outcomes(); },
                            key: (one) => one.index,
                            children: (one) => h('div', { class: 'contents' },
                                MarketOutcome({
                                    get outcome() { return one(); },
                                    get picked() { return picked() === one().index; },
                                    get open() { return open(); },
                                    onPick: (index) => setPicked.set(index)
                                })
                            )
                        })
                    ),
                    h('p', { class: 'facts text-ui-xs text-muted', 'data-market-pool': true },
                        h('span', {}, () => poolWords()),
                        h('span', {}, () => bettorsWords())
                    )
                ]
            }),
            Show({
                get when() { return disclosing(); },
                children: () => h('section',
                    {
                        class: 'flex flex-col gap-3 rounded-tile border border-line bg-sunk p-3',
                        'aria-labelledby': 'market-disclosure',
                        'data-disclosure': true
                    },
                    h('h3', { id: 'market-disclosure', class: 'text-ui-md font-semibold text-text' },
                        () => locale.t('market.disclosure.title')
                    ),
                    h('ul', { class: 'flex list-disc flex-col gap-1.5 ps-5 text-ui-sm text-muted' },
                        h('li', {}, () => locale.t('market.disclosure.pool')),
                        h('li', {}, () => locale.t('market.disclosure.win')),
                        h('li', {}, () => locale.t('market.disclosure.refund')),
                        h('li', {}, () => locale.t('market.disclosure.wait')),
                        h('li', {}, () => locale.t('market.disclosure.money'))
                    ),
                    Button({
                        variant: 'primary',
                        block: true,
                        onClick: () => void markets.disclose(),
                        children: () => locale.t('market.disclosure.accept')
                    })
                )
            }),
            Show({
                get when() { return needsTerms(); },
                children: () => h('div', { class: 'flex flex-col gap-2 rounded-tile border border-line bg-sunk p-3' },
                    h('p', { class: 'text-ui-sm text-text' }, () => locale.t('market.may.terms')),
                    Link({
                        to: '/app/me/wallet',
                        class: 'self-start text-ui-sm font-semibold text-accent underline-offset-2 hover:underline',
                        onClick: () => props.close(),
                        children: () => locale.t('market.toWallet')
                    })
                )
            }),
            Show({
                get when() { return resting(); },
                children: () => h('p', { class: 'rounded-tile border border-line bg-sunk p-3 text-ui-sm text-muted' },
                    () => locale.t('market.refused.market-break')
                )
            }),
            Show({
                get when() { return choosing(); },
                children: () => h('fieldset', { class: 'flex flex-col gap-3' },
                    h('legend', { class: 'mb-2 text-ui-sm font-semibold text-text' }, () => locale.t('market.amount')),
                    h('ul', { class: 'grid grid-cols-3 gap-2' },
                        For({
                            get each() { return presets(); },
                            key: (wei) => wei,
                            children: (wei) => h('li', {},
                                h('button',
                                    {
                                        type: 'button',
                                        class: () => [
                                            'flex min-h-11 w-full cursor-pointer items-center justify-center gap-1 rounded-control border text-ui-md font-semibold transition-colors',
                                            !typing() && chosen() === wei()
                                                ? 'border-accent bg-accent-fill/15 text-text'
                                                : 'border-line bg-field text-muted hover:bg-raised'
                                        ].join(' '),
                                        'aria-pressed': () => !typing() && chosen() === wei(),
                                        'data-preset': () => wei(),
                                        onClick: () => pickAmount(wei())
                                    },
                                    h('span', { class: 'tally' }, () => figure(wei())),
                                    ' NURA '
                                )
                            )
                        })
                    ),
                    h('button',
                        {
                            type: 'button',
                            class: 'min-h-11 cursor-pointer self-start text-ui-sm font-semibold text-accent underline-offset-2 hover:underline',
                            'data-other': true,
                            'aria-pressed': () => typing(),
                            onClick: () => setTyping.set(true)
                        },
                        () => locale.t('market.other')
                    ),
                    Show({
                        get when() { return typing(); },
                        children: () => h('div', { class: 'flex flex-col gap-1' },
                            Input({
                                id: 'market-other',
                                get value() { return typed(); },
                                onInput: (value) => setTyped.set(value),
                                onBlur: () => setLeft.set(left() || typed().trim() !== ''),
                                inputmode: 'decimal',
                                autofocus: true,
                                get label() { return locale.t('market.other'); },
                                get invalid() { return badTyping(); },
                                get describedBy()
                                {
                                    return describedBy('market-other', badTyping() ? badWords() : null);
                                },
                                get onEnter() { return place; }
                            }),
                            Show({
                                get when() { return badTyping(); },
                                fallback: () => h('p', { id: 'market-other-hint', class: 'text-ui-xs text-muted' },
                                    () => rangeWords()
                                ),
                                children: () => h('p',
                                    {
                                        id: 'market-other-error',
                                        class: 'text-ui-xs font-medium text-danger',
                                        role: 'alert',
                                        'data-bad-amount': true
                                    },
                                    () => badWords()
                                )
                            })
                        )
                    })
                )
            }),
            Show({
                get when() { return elsewhere(); },
                children: () => h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('market.busy'))
            }),
            Show({
                get when() { return working(); },
                children: () => h('div',
                    {
                        role: 'status',
                        class: 'flex items-start gap-3 rounded-tile border border-line bg-sunk p-3',
                        'data-place-step': () => step() ?? ''
                    },
                    Spinner({ get size() { return 16; } }),
                    h('div', { class: 'flex min-w-0 flex-col gap-1' },
                        h('p', { class: 'text-ui-sm text-text' }, () => stepWords()),
                        Show({
                            get when() { return linked(); },
                            children: () => h('a',
                                {
                                    target: '_blank',
                                    rel: 'noopener noreferrer',
                                    class: 'text-ui-sm font-semibold text-accent underline-offset-2 hover:underline',
                                    href: () => link() ?? ''
                                },
                                () => locale.t('market.step.transaction')
                            )
                        })
                    )
                )
            }),
            Show({
                get when() { return finished(); },
                children: () => h('div',
                    {
                        role: 'status',
                        class: 'flex items-start gap-3 rounded-tile border border-live/40 bg-live/10 p-3',
                        'data-place-step': 'done'
                    },
                    Icon({ name: 'check-circle', get size() { return 18; }, class: 'shrink-0 text-live' }),
                    h('div', { class: 'flex min-w-0 flex-col gap-1' },
                        h('p', { class: 'text-ui-sm font-semibold text-text' }, () => doneWords()),
                        Show({
                            get when() { return linked(); },
                            children: () => h('a',
                                {
                                    target: '_blank',
                                    rel: 'noopener noreferrer',
                                    class: 'text-ui-sm font-semibold text-accent underline-offset-2 hover:underline',
                                    href: () => link() ?? ''
                                },
                                () => locale.t('market.step.transaction')
                            )
                        })
                    )
                )
            }),
            Show({
                get when() { return failed(); },
                children: () => h('div',
                    {
                        role: 'alert',
                        class: 'flex flex-col gap-2 rounded-tile border border-gold/40 bg-gold/10 p-3',
                        'data-place-step': 'failed'
                    },
                    Show({
                        get when() { return plainFail(); },
                        children: () => h('p', { class: 'text-ui-sm text-text' }, () => failWords())
                    }),
                    Show({
                        get when() { return short(); },
                        children: () => [
                            h('p', { class: 'text-ui-sm text-text' }, () => shortWords()),
                            h('a',
                                {
                                    target: '_blank',
                                    rel: 'noopener noreferrer',
                                    class: 'self-start text-ui-sm font-semibold text-accent underline-offset-2 hover:underline',
                                    href: NURA_CHAIN.site
                                },
                                () => locale.t('market.getNura')
                            )
                        ]
                    })
                )
            }),
            Show({
                get when() { return choosing(); },
                children: () => [
                    Button({
                        variant: 'primary',
                        size: 'lg',
                        block: true,
                        leading: 'coins',
                        get disabled() { return unpicked(); },
                        get onClick() { return place; },
                        children: () => placeWords()
                    }),
                    Show({
                        get when() { return estimated(); },
                        children: () => h('p', { class: 'text-ui-sm text-muted', 'data-estimate': true },
                            () => estimateWords()
                        )
                    }),
                    h('p', { class: 'text-ui-xs text-faint' }, () => feeWords(), ' ', () => locale.t('market.money'))
                ]
            }),
            Show({
                get when() { return holding(); },
                children: () => h('section', { class: 'flex flex-col gap-2', 'aria-labelledby': 'market-yours', 'data-yours': true },
                    h('h3', { id: 'market-yours', class: 'text-ui-sm font-semibold text-text' },
                        () => locale.t('market.yours')
                    ),
                    h('ul', { class: 'divide-y divide-line rounded-panel border border-line bg-field' },
                        For({
                            get each() { return yours(); },
                            key: (one) => one.id,
                            children: (one) => h('li', {},
                                MarketPositionRow({ get position() { return one(); }, get now() { return now(); } })
                            )
                        })
                    ),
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
                                    onClick: () => claim(one().ids),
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
                        get when() { return claimWorking(); },
                        children: () => h('div',
                            {
                                role: 'status',
                                class: 'flex items-start gap-3 rounded-tile border border-line bg-sunk p-3',
                                'data-claim-step': () => claiming()?.step ?? ''
                            },
                            Spinner({ get size() { return 16; } }),
                            h('p', { class: 'text-ui-sm text-text' }, () => claimStepWords())
                        )
                    }),
                    Show({
                        get when() { return claimDone(); },
                        children: () => h('p',
                            {
                                role: 'status',
                                class: 'rounded-tile border border-live/40 bg-live/10 p-3 text-ui-sm font-semibold text-text',
                                'data-claim-step': 'done'
                            },
                            () => claimDoneWords()
                        )
                    }),
                    Show({
                        get when() { return claimFailed(); },
                        children: () => h('p',
                            {
                                role: 'alert',
                                class: 'rounded-tile border border-gold/40 bg-gold/10 p-3 text-ui-sm text-text',
                                'data-claim-step': 'failed'
                            },
                            () => claimFailWords()
                        )
                    })
                )
            })
        );
    });
}
