import { useHead, createSignal, createMemo, onMount, Show, h, For, componentScope } from 'azerothjs';

import ConfirmSheet from '../../../shared/ui/confirm-sheet.component.ts';
import FeatureOff from '../components/feature-off.component.ts';
import Page from '../../../shared/ui/page.component.ts';
import PageHeader from '../../../shared/ui/page-header.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import Panel from '../../../shared/ui/panel.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import Toggle from '../../../shared/ui/switch.component.ts';
import DonationsHistory from '../../donate/components/donations-history.component.ts';
import LazyMarketPositions from '../../market/components/lazy-market-positions.component.ts';
import VaultGames from '../components/vault-games.component.ts';
import VaultMove, { type Deposits } from '../components/vault-move.component.ts';
import { GAMES } from '../../../shared/data/games.ts';
import { nuraOf } from '../lib/nura.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useAccount } from '../../account/stores/account.store.ts';
import { useDonations } from '../../donate/stores/donations.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { useVault } from '../stores/vault.store.ts';

interface Rest
{
    days: 1 | 7 | 30;
    label: MessageKey;
    ask: MessageKey;
}

const RESTS: Rest[] = [
    { days: 1, label: 'vault.break.day', ask: 'vault.break.ask.1' },
    { days: 7, label: 'vault.break.week', ask: 'vault.break.ask.7' },
    { days: 30, label: 'vault.break.month', ask: 'vault.break.ask.30' }
];

export default function WalletPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const vaults = useVault();
        const account = useAccount();
        const overlay = useOverlay();
        const toasts = useToasts();
        const donations = useDonations();

        useHead({ title: () => locale.t('vault.title') });
        const [adult, setAdult] = createSignal(false);
        const [accepting, setAccepting] = createSignal(false);
        const held = createMemo(() => vaults.state());
        const vault = createMemo(() =>
        {
            const heldNow = held();
            return heldNow !== null && heldNow.configured ? heldNow : null;
        });
        const awaited = createMemo(() => held() === null && vaults.loading());
        const refused = createMemo(() => held() === null && !vaults.loading() && vaults.failed());
        const off = createMemo(() =>
        {
            const heldNow = held();
            return heldNow !== null && !heldNow.configured;
        });
        const open = createMemo(() => vault() !== null);
        const donating = createMemo(() => donations.state()?.open === true);
        const donationsOff = createMemo(() => donations.state()?.open === false);
        const may = createMemo(() => vault()?.may ?? null);
        const walletless = createMemo(() => may() === 'paid-wallet');
        const minor = createMemo(() => may() === 'paid-minor');
        const unsworn = createMemo(() => may() === 'paid-terms');
        const resting = createMemo(() =>
        {
            const mayNow = may();
            return mayNow === 'yes' || mayNow === 'paid-break';
        });
        const onBreak = createMemo(() => may() === 'paid-break' && vault()?.breakUntil !== undefined);
        const balances = createMemo(() => vault()?.balances ?? null);
        const counted = createMemo(() => balances() !== null);
        const figure = (wei: string | undefined) => locale.n(nuraOf(wei ?? '0'), { maximumFractionDigits: 4 });
        const free = createMemo(() => figure(balances()?.free));
        const inPlay = createMemo(() => figure(balances()?.locked));
        const inWallet = createMemo(() => figure(balances()?.wallet));
        const deposits = createMemo(() => (may() === 'yes' ? (vault()?.paused === true ? 'paused' : 'open') : 'none') as Deposits);
        const moving = createMemo(() => counted() && (deposits() !== 'none' || BigInt(balances()?.free ?? '0') > 0n));
        const percent = (bps: number) => locale.n(bps / 10_000, { style: 'percent', maximumFractionDigits: 2 });
        const fee = createMemo(() => percent(vault()?.fee ?? 0));
        const ownFees = createMemo(() => vault() === null
            ? ''
            : locale.list(GAMES.filter((game) => (vault()!.games[game.id] ?? vault()!.fee) !== vault()!.fee).map((game) => `${ locale.t(game.nameKey) } ${ percent(vault()!.games[game.id]) }`)));
        const until = createMemo(() => { const vaultNow = vault(); return vaultNow?.breakUntil === undefined
            ? ''
            : locale.t('vault.break.until', { date: locale.date(Date.parse(vaultNow.breakUntil), { dateStyle: 'medium', timeStyle: 'short' }) }); });
        const owner = createMemo(() => account.user()?.id ?? '');
        const chainId = createMemo(() => vault()?.chainId ?? 0);
        const reclaimAfter = createMemo(() => vault()?.reclaimAfter ?? 0);
        const unreachedLead = createMemo(() => vaults.unreached() ? locale.t('vault.unreached') : undefined);
        onMount(() => {
            return vaults.listen();
        });
        const accept = async () =>
        {
            if (accepting())
            {
                return;
            }

            setAccepting.set(true);

            const said = await vaults.accept();

            setAccepting.set(false);

            if (said !== null)
            {
                toasts.show({ kind: 'error', text: locale.t(said) });
            }
        };

        const rest = async (one: Rest) =>
        {
            const yes = await overlay.open(
                ConfirmSheet,
                {
                    title: locale.t(one.ask),
                    lead: locale.t('vault.break.askLead'),
                    confirm: locale.t('vault.break.confirm'),
                    destructive: true
                },
                { label: locale.t(one.ask) }
            ).closed;

            if (yes !== true)
            {
                return;
            }

            const said = await vaults.rest(one.days);

            toasts.show(said === null
                ? { kind: 'success', text: locale.t('vault.break.taken') }
                : { kind: 'error', text: locale.t(said) });
        };

        return Page({
            width: 'narrow',
            get label() { return locale.t('vault.title'); },
            onRefresh: () => void vaults.refresh(),
            children: () => [
                PageHeader({
                    get title() { return locale.t('vault.title'); },
                    get lead() { return locale.t('vault.lead'); }
                }),
                Show({
                    get when() { return awaited(); },
                    children: () => h('div', { class: 'flex flex-col gap-4', 'data-reading': true },
                        h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                        Skeleton({ get lines() { return 3; }, class: 'rounded-panel border border-line bg-field p-4' }),
                        Skeleton({ get lines() { return 4; }, class: 'rounded-panel border border-line bg-field p-4' })
                    )
                }),
                Show({
                    get when() { return refused(); },
                    children: () => ErrorState({
                        get error() { return vaults.error(); },
                        get title() { return locale.t('vault.failed'); },
                        get lead() { return unreachedLead(); },
                        onRetry: () => void vaults.refresh()
                    })
                }),
                Show({ get when() { return off(); }, children: () => FeatureOff({ feature: 'paid' }) }),
                Show({
                    get when() { return open(); },
                    children: () => h('div', { class: 'flex flex-col gap-6' },
                        Show({
                            get when() { return walletless(); },
                            children: () => EmptyState({
                                icon: 'wallet',
                                get title() { return locale.t('tables.refused.paid-wallet'); }
                            })
                        }),
                        Show({
                            get when() { return counted(); },
                            children: () => h('dl',
                                {
                                    class: 'divide-y divide-line rounded-panel border border-line bg-field',
                                    'aria-label': () => locale.t('vault.title')
                                },
                                h('div', { class: 'flex items-baseline justify-between gap-3 px-4 py-3' },
                                    h('dt', { class: 'text-ui-sm text-muted' }, () => locale.t('vault.free')),
                                    h('dd', { class: 'text-ui-2xl font-bold text-text' },
                                        h('span', { class: 'tally' }, () => free()),
                                        ' NURA'
                                    )
                                ),
                                h('div', { class: 'flex items-baseline justify-between gap-3 px-4 py-3' },
                                    h('dt', { class: 'text-ui-sm text-muted' }, () => locale.t('vault.inPlay')),
                                    h('dd', { class: 'text-ui-md font-semibold text-text' },
                                        h('span', { class: 'tally' }, () => inPlay()),
                                        ' NURA'
                                    )
                                ),
                                h('div', { class: 'flex items-baseline justify-between gap-3 px-4 py-3' },
                                    h('dt', { class: 'text-ui-sm text-muted' }, () => locale.t('vault.inWallet')),
                                    h('dd', { class: 'text-ui-md font-semibold text-text' },
                                        h('span', { class: 'tally' }, () => inWallet()),
                                        ' NURA'
                                    )
                                )
                            )
                        }),
                        Show({
                            get when() { return minor(); },
                            children: () => Panel({
                                tone: 'sunk',
                                class: 'text-ui-sm text-muted',
                                children: () => locale.t('tables.refused.paid-minor')
                            })
                        }),
                        Show({
                            get when() { return unsworn(); },
                            children: () => Panel({
                                section: true,
                                stack: 'md',
                                labelledBy: 'vault-terms',
                                children: () => [
                                    h('h2', { id: 'vault-terms', class: 'text-ui-lg font-semibold text-text' },
                                        () => locale.t('vault.terms.title')
                                    ),
                                    h('p', { class: 'text-ui-base text-muted' },
                                        () => locale.t('vault.terms.lead', { fee: fee() })
                                    ),
                                    Show({
                                        get when() { return ownFees() !== ''; },
                                        children: () => h('p', { class: 'text-ui-base text-muted', 'data-own-fees': true },
                                            () => locale.t('vault.terms.games', { games: ownFees() })
                                        )
                                    }),
                                    Toggle({
                                        get checked() { return adult(); },
                                        get label() { return locale.t('vault.terms.adult'); },
                                        onChange: (on) => setAdult.set(on)
                                    }),
                                    Button({
                                        variant: 'primary',
                                        class: 'self-start',
                                        get disabled() { return !adult(); },
                                        get loading() { return accepting(); },
                                        onClick: () => void accept(),
                                        children: () => locale.t('vault.terms.accept')
                                    })
                                ]
                            })
                        }),
                        Show({
                            get when() { return moving(); },
                            children: () => VaultMove({
                                get free() { return balances()?.free ?? '0'; },
                                get wallet() { return balances()?.wallet ?? '0'; },
                                get deposits() { return deposits(); }
                            })
                        }),
                        Show({
                            get when() { return resting(); },
                            children: () => Panel({
                                section: true,
                                stack: 'md',
                                labelledBy: 'vault-break',
                                children: () => [
                                    h('h2', { id: 'vault-break', class: 'text-ui-lg font-semibold text-text' },
                                        () => locale.t('vault.break.title')
                                    ),
                                    h('p', { class: 'text-ui-base text-muted' }, () => locale.t('vault.break.lead')),
                                    Show({
                                        get when() { return onBreak(); },
                                        children: () => h('p', { class: 'text-ui-sm font-semibold text-text' },
                                            () => until()
                                        )
                                    }),
                                    h('ul', { class: 'flex flex-wrap gap-2' },
                                        For({
                                            get each() { return RESTS; },
                                            key: (one) => one.days,
                                            children: (one) => h('li', {},
                                                Button({
                                                    variant: 'outline',
                                                    onClick: () => void rest(one()),
                                                    children: () => locale.t(one().label)
                                                })
                                            )
                                        })
                                    )
                                ]
                            })
                        }),
                        Show({
                            get when() { return counted(); },
                            children: () => VaultGames({
                                get owner() { return owner(); },
                                get chainId() { return chainId(); },
                                get reclaimAfter() { return reclaimAfter(); }
                            })
                        })
                    )
                }),
                Show({ get when() { return donating(); }, children: () => DonationsHistory({ class: 'mt-6' }) }),
                Show({
                    get when() { return donationsOff(); },
                    children: () => FeatureOff({ feature: 'donations', class: 'mt-6' })
                }),
                LazyMarketPositions({ class: 'mt-6' })
            ]
        });
    });
}
