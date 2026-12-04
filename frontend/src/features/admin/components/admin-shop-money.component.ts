import { createResource, Link, createSignal, createMemo, h, Show, componentScope } from 'azerothjs';

import { may } from '../../../../../backend/src/contract.ts';
import { client, type WalletCall } from '../../../shared/api/api.ts';
import { nuraOf, parseNura } from '../../wallet/lib/nura.ts';
import { ownerSends } from '../../calls/lib/owner-call.ts';
import { shortAddress } from '../../wallet/lib/wallet.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useSession } from '../../account/stores/session.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { useVault } from '../../wallet/stores/vault.store.ts';
import ConfirmSheet from '../../../shared/ui/confirm-sheet.ts';
import FeatureOff from '../../wallet/components/feature-off.component.ts';
import Badge from '../../../shared/ui/badge.ts';
import Button from '../../../shared/ui/button.ts';
import ErrorState from '../../../shared/ui/error-state.ts';
import Field from '../../../shared/ui/field.ts';
import Input from '../../../shared/ui/input.ts';
import Panel from '../../../shared/ui/panel.ts';
import Skeleton from '../../../shared/ui/skeleton.ts';

export default function AdminShopMoney()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const vaults = useVault();
        const session = useSession();
        const toasts = useToasts();
        const overlay = useOverlay();

        const money = createResource(() => true, () => client.admin.shopMoney(), { name: 'admin.shop.money' });
        const [withdrawText, setWithdrawText] = createSignal('');
        const [withdrawTold, setWithdrawTold] = createSignal(null as string | null);
        const [sellerText, setSellerText] = createSignal('');
        const [sellerTold, setSellerTold] = createSignal(null as string | null);
        const nura = (wei: string | bigint) => locale.n(nuraOf(wei), { maximumFractionDigits: 4 });
        const held = createMemo(() => money.data() ?? null);
        const trouble = createMemo(() => money.error());
        const waiting = createMemo(() => held() === null && trouble() === null);
        const failed = createMemo(() => held() === null && trouble() !== null);
        const off = createMemo(() =>
        {
            const heldNow = held();
            return heldNow !== null && !heldNow.configured;
        });
        const open = createMemo(() =>
        {
            const heldNow = held();
            return heldNow !== null && heldNow.configured ? heldNow : null;
        });
        const shown = createMemo(() => open() !== null);
        const revenue = createMemo(() =>
        {
            const openNow = open();
            return openNow === null ? '' : nura(openNow.revenue);
        });
        const owed = createMemo(() =>
        {
            const openNow = open();
            return openNow === null ? '' : nura(openNow.owed);
        });
        const holds = createMemo(() =>
        {
            const openNow = open();
            return openNow === null ? '' : nura(openNow.held);
        });
        const solvent = createMemo(() => open()?.solvent ?? true);
        const paused = createMemo(() => open()?.paused ?? false);
        const seller = createMemo(() =>
        {
            const openNow = open();
            return openNow === null ? '' : shortAddress(openNow.seller.address);
        });
        const lost = createMemo(() =>
        {
            const openNow = open();
            return openNow !== null && !openNow.seller.allowed;
        });
        const named = createMemo(() =>
        {
            const openNow = open();
            return openNow !== null && openNow.seller.named.toLowerCase() !== openNow.seller.address.toLowerCase();
        });
        const namedWords = createMemo(() =>
        {
            const openNow = open();
            return openNow === null
                ? ''
                : locale.t('admin.shopMoney.sellerNamed', { address: shortAddress(openNow.seller.named) });
        });
        const owner = createMemo(() => may(session.account()?.staff ?? null, 'wallet'));
        const mayChange = createMemo(() => owner() && (open()?.roles.owner ?? false));
        const mayPause = createMemo(() => owner() && (open()?.roles.pauser ?? false));
        const mayNothing = createMemo(() =>
        {
            const openNow = open();
            return owner() && openNow !== null && !openNow.roles.owner && !openNow.roles.pauser;
        });
        const undelivered = createMemo(() => open()?.undelivered ?? 0);
        const anyUndelivered = createMemo(() => undelivered() > 0);
        const undeliveredWords = createMemo(() => locale.plural('admin.shopMoney.undelivered', undelivered()));
        const refunding = createMemo(() => open()?.refunding ?? 0);
        const anyRefunding = createMemo(() => refunding() > 0);
        const refundingWords = createMemo(() => locale.plural('admin.shopMoney.refunding', refunding()));
        const act = async (compose: () => Promise<WalletCall>, done: string) =>
        {
            const answer = await ownerSends(vaults, compose);

            if (answer !== null)
            {
                toasts.show({ kind: 'error', text: locale.t(answer) });
                return false;
            }

            await money.refetch();
            toasts.show({ kind: 'success', text: done });
            return true;
        };

        const typedWithdraw = (value: string) =>
        {
            setWithdrawText.set(value);
            setWithdrawTold.set(null);
        };

        const typedSeller = (value: string) =>
        {
            setSellerText.set(value);
            setSellerTold.set(null);
        };

        const withdraw = async () =>
        {
            const wei = parseNura(withdrawText());

            if (wei === null || wei <= 0n)
            {
                setWithdrawTold.set(locale.t('admin.shopMoney.withdrawBad'));
                return;
            }

            if (await act(() => client.admin.shopWithdraw({ input: { amount: wei.toString() } }), locale.t('admin.shopMoney.withdrawDone', { amount: nura(wei) })))
            {
                setWithdrawText.set('');
            }
        };

        const allRevenue = () =>
        {
            setWithdrawText.set(open() === null ? '' : String(nuraOf(open()!.revenue)));
            setWithdrawTold.set(null);
        };

        const changeSeller = async () =>
        {
            const address = sellerText().trim();

            if (!/^0x[0-9a-fA-F]{40}$/.test(address))
            {
                setSellerTold.set(locale.t('admin.shopMoney.sellerBad'));
                return;
            }

            const yes = await overlay.open(
                ConfirmSheet,
                {
                    title: locale.t('admin.shopMoney.sellerAsk', { address: shortAddress(address) }),
                    lead: locale.t('admin.shopMoney.sellerAskLead'),
                    confirm: locale.t('admin.shopMoney.sellerSend'),
                    cancel: locale.t('admin.shopMoney.sellerNo'),
                    destructive: true
                },
                { label: locale.t('admin.shopMoney.seller') }
            ).closed === true;

            if (yes && await act(() => client.admin.shopSeller({ input: { address } }), locale.t('admin.shopMoney.sellerDone', { address: shortAddress(address) })))
            {
                setSellerText.set('');
            }
        };

        const pause = async (on: boolean) =>
        {
            const yes = !on || await overlay.open(
                ConfirmSheet,
                { title: locale.t('admin.shopMoney.pauseAsk'), lead: locale.t('admin.shopMoney.pauseLead'), confirm: locale.t('admin.shopMoney.pauseYes'), cancel: locale.t('admin.shopMoney.pauseNo'), destructive: true },
                { label: locale.t('admin.shopMoney.pause') }
            ).closed === true;

            if (yes)
            {
                await act(() => client.admin.shopPause({ input: { paused: on } }), locale.t(on ? 'admin.shopMoney.pausedDone' : 'admin.shopMoney.resumed'));
            }
        };

        return h('section',
            { class: 'flex flex-col gap-4 pt-8', 'aria-labelledby': 'admin-shop-money', 'data-shop-money': true },
            h('div', { class: 'flex flex-col gap-1' },
                h('h2', { id: 'admin-shop-money', class: 'title text-ui-2xl text-text' },
                    () => locale.t('admin.shopMoney.title')
                ),
                h('p', { class: 'text-ui-md text-muted' }, () => locale.t('admin.shopMoney.lead'))
            ),
            Show({ get when() { return waiting(); }, children: () => Skeleton({ get lines() { return 3; } }) }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({
                    get error() { return trouble(); },
                    get title() { return locale.t('admin.shopMoney.failed'); },
                    onRetry: () => void money.refetch()
                })
            }),
            Show({ get when() { return off(); }, children: () => FeatureOff({ feature: 'shop' }) }),
            Show({
                get when() { return shown(); },
                children: () => h('div', { class: 'flex flex-col gap-4' },
                    h('dl', { class: 'grid grid-cols-2 gap-3 sm:grid-cols-4' },
                        h('div',
                            {
                                class: 'flex flex-col gap-1 rounded-tile border border-line bg-field p-3',
                                'data-fact': 'revenue'
                            },
                            h('dt', { class: 'text-ui-xs text-muted' }, () => locale.t('admin.shopMoney.revenue')),
                            h('dd', { class: 'text-ui-lg font-semibold text-text' },
                                h('span', { class: 'tally' }, () => revenue()),
                                ' ', () => locale.plural('wallet.unit', nuraOf(open()?.revenue ?? '0'))
                            )
                        ),
                        h('div',
                            {
                                class: 'flex flex-col gap-1 rounded-tile border border-line bg-field p-3',
                                'data-fact': 'owed'
                            },
                            h('dt', { class: 'text-ui-xs text-muted' }, () => locale.t('admin.shopMoney.owed')),
                            h('dd', { class: 'text-ui-lg font-semibold text-text' },
                                h('span', { class: 'tally' }, () => owed()),
                                ' ', () => locale.plural('wallet.unit', nuraOf(open()?.owed ?? '0'))
                            )
                        ),
                        h('div',
                            {
                                class: 'flex flex-col gap-1 rounded-tile border border-line bg-field p-3',
                                'data-fact': 'held'
                            },
                            h('dt', { class: 'text-ui-xs text-muted' }, () => locale.t('admin.shopMoney.held')),
                            h('dd', { class: 'text-ui-lg font-semibold text-text' },
                                h('span', { class: 'tally' }, () => holds()),
                                ' ', () => locale.plural('wallet.unit', nuraOf(open()?.held ?? '0'))
                            ),
                            h('dd', { class: 'flex', 'data-solvent': () => solvent() ? 'yes' : 'no' },
                                Badge({
                                    dot: true,
                                    get text()
                                    {
                                        return solvent()
                                            ? locale.t('admin.shopMoney.solvent')
                                            : locale.t('admin.shopMoney.short');
                                    },
                                    get tone() { return solvent() ? 'live' : 'danger'; }
                                })
                            )
                        )
                    ),
                    h('p', { class: 'flex', 'data-paused': () => paused() ? 'yes' : 'no' },
                        Badge({
                            dot: true,
                            get text()
                            {
                                return paused()
                                    ? locale.t('admin.shopMoney.paused')
                                    : locale.t('admin.shopMoney.selling');
                            },
                            get tone() { return paused() ? 'gold' : 'live'; }
                        })
                    ),
                    Panel({
                        pad: 'md',
                        stack: 'sm',
                        children: () => [
                            h('h3', { class: 'text-ui-md font-semibold text-text' },
                                () => locale.t('admin.shopMoney.orders')
                            ),
                            Show({
                                get when() { return anyUndelivered(); },
                                fallback: () => h('p', { class: 'text-ui-sm text-text', 'data-undelivered': 'none' },
                                    () => locale.t('admin.shopMoney.undeliveredNone')
                                ),
                                children: () => Link({
                                    to: '/admin/shop?view=orders&state=undelivered',
                                    class: 'inline-flex min-h-11 items-center gap-1.5 self-start text-ui-sm font-semibold text-danger hover:underline',
                                    'data-undelivered': true,
                                    children: () => [
                                        h('span', { class: 'tally' }, () => locale.n(undelivered())),
                                        ' ',
                                        h('span', {}, () => undeliveredWords())
                                    ]
                                })
                            }),
                            Show({
                                get when() { return anyRefunding(); },
                                children: () => h('p', { class: 'text-ui-sm text-muted', 'data-refunding': true },
                                    h('span', { class: 'tally' }, () => locale.n(refunding())),
                                    ' ',
                                    () => refundingWords()
                                )
                            })
                        ]
                    }),
                    Panel({
                        pad: 'md',
                        stack: 'sm',
                        children: () => [
                            h('h3', { class: 'text-ui-md font-semibold text-text' },
                                () => locale.t('admin.shopMoney.seller')
                            ),
                            h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('admin.shopMoney.sellerLead')),
                            h('p', { class: 'truncate text-ui-sm text-text', dir: 'ltr', 'data-seller': true },
                                () => seller()
                            ),
                            Show({
                                get when() { return lost(); },
                                children: () => h('p',
                                    { class: 'text-ui-sm font-semibold text-danger', role: 'alert', 'data-lost': true },
                                    () => locale.t('admin.shopMoney.sellerLost')
                                )
                            }),
                            Show({
                                get when() { return named(); },
                                children: () => h('p', { class: 'text-ui-sm text-muted', 'data-named': true },
                                    () => namedWords()
                                )
                            }),
                            Show({
                                get when() { return mayChange(); },
                                children: () => Field({
                                    id: 'admin-shop-seller',
                                    get label() { return locale.t('admin.shopMoney.sellerLabel'); },
                                    get hint() { return locale.t('admin.shopMoney.sellerHint'); },
                                    get error() { return sellerTold(); },
                                    children: () => h('div', { class: 'flex flex-wrap items-center gap-2' },
                                        Input({
                                            id: 'admin-shop-seller',
                                            class: 'min-w-40 flex-1',
                                            get value() { return sellerText(); },
                                            autocomplete: 'off',
                                            enterkeyhint: 'send',
                                            get invalid() { return sellerTold() !== null; },
                                            get describedBy()
                                            {
                                                return sellerTold() !== null
                                                    ? 'admin-shop-seller-error'
                                                    : 'admin-shop-seller-hint';
                                            },
                                            get onInput() { return typedSeller; },
                                            onEnter: () => void changeSeller()
                                        }),
                                        Button({
                                            variant: 'outline',
                                            get loading() { return vaults.busy(); },
                                            onClick: () => void changeSeller(),
                                            children: () => locale.t('admin.shopMoney.sellerSend')
                                        })
                                    )
                                })
                            })
                        ]
                    }),
                    Show({
                        get when() { return owner(); },
                        fallback: () => h('p', { class: 'text-ui-sm text-muted', 'data-role': 'owner-only' },
                            () => locale.t('admin.shopMoney.ownerOnly')
                        ),
                        children: () => Panel({
                            pad: 'md',
                            stack: 'sm',
                            children: () => [
                                h('h3', { class: 'text-ui-md font-semibold text-text' },
                                    () => locale.t('admin.shopMoney.roles')
                                ),
                                Show({
                                    get when() { return mayChange(); },
                                    children: () => h('p', { class: 'text-ui-sm text-text', 'data-role': 'owner' },
                                        () => locale.t('admin.shopMoney.mayChange')
                                    )
                                }),
                                Show({
                                    get when() { return mayPause(); },
                                    children: () => h('p', { class: 'text-ui-sm text-text', 'data-role': 'pauser' },
                                        () => locale.t('admin.shopMoney.mayPause')
                                    )
                                }),
                                Show({
                                    get when() { return mayNothing(); },
                                    children: () => h('p', { class: 'text-ui-sm text-muted', 'data-role': 'none' },
                                        () => locale.t('admin.shopMoney.mayNothing')
                                    )
                                })
                            ]
                        })
                    }),
                    Show({
                        get when() { return mayChange(); },
                        children: () => Panel({
                            pad: 'md',
                            stack: 'md',
                            children: () => Field({
                                id: 'admin-shop-withdraw',
                                get label() { return locale.t('admin.shopMoney.withdrawLabel'); },
                                get hint() { return locale.t('vault.amountHint'); },
                                get error() { return withdrawTold(); },
                                children: () => h('div', { class: 'flex flex-wrap items-center gap-2' },
                                    Input({
                                        id: 'admin-shop-withdraw',
                                        class: 'min-w-40 flex-1',
                                        get value() { return withdrawText(); },
                                        inputmode: 'decimal',
                                        autocomplete: 'off',
                                        enterkeyhint: 'send',
                                        get invalid() { return withdrawTold() !== null; },
                                        get describedBy()
                                        {
                                            return withdrawTold() !== null
                                                ? 'admin-shop-withdraw-error'
                                                : 'admin-shop-withdraw-hint';
                                        },
                                        get onInput() { return typedWithdraw; },
                                        onEnter: () => void withdraw()
                                    }),
                                    Button({
                                        variant: 'ghost',
                                        get onClick() { return allRevenue; },
                                        children: () => locale.t('vault.max')
                                    }),
                                    Button({
                                        variant: 'outline',
                                        get loading() { return vaults.busy(); },
                                        onClick: () => void withdraw(),
                                        children: () => locale.t('admin.shopMoney.withdrawSend')
                                    })
                                )
                            })
                        })
                    }),
                    Show({
                        get when() { return mayPause(); },
                        children: () => Panel({
                            pad: 'md',
                            stack: 'sm',
                            children: () => [
                                h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('admin.shopMoney.pauseLead')),
                                Show({
                                    get when() { return paused(); },
                                    fallback: () => Button({
                                        variant: 'destructive',
                                        class: 'self-start',
                                        get loading() { return vaults.busy(); },
                                        onClick: () => void pause(true),
                                        children: () => locale.t('admin.shopMoney.pause')
                                    }),
                                    children: () => Button({
                                        variant: 'primary',
                                        class: 'self-start',
                                        get loading() { return vaults.busy(); },
                                        onClick: () => void pause(false),
                                        children: () => locale.t('admin.shopMoney.resume')
                                    })
                                })
                            ]
                        })
                    })
                )
            })
        );
    });
}
