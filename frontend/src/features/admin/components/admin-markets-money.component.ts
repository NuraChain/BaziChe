import { createResource, createSignal, createMemo, h, Show, componentScope } from 'azerothjs';

import { may } from '../../../../../backend/src/contract.ts';
import { client, type WalletCall } from '../../../shared/api/api.ts';
import { ownerSends } from '../../calls/lib/owner-call.ts';
import { shortAddress } from '../../wallet/lib/wallet.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useSession } from '../../account/stores/session.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { useVault } from '../../wallet/stores/vault.store.ts';
import ConfirmSheet from '../../../shared/ui/confirm-sheet.component.ts';
import FeatureOff from '../../wallet/components/feature-off.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import Field from '../../../shared/ui/field.component.ts';
import Input from '../../../shared/ui/input.component.ts';
import Panel from '../../../shared/ui/panel.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';

/**
 * Who operates the markets, beside the vault's referee and the shop's seller: the server's key signs
 * every position and settles every market, and when that key is replaced NuraChain has to be told by
 * the owner's wallet, or no market can be backed or paid out.
 */
export default function AdminMarketsMoney()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const vaults = useVault();
        const session = useSession();
        const toasts = useToasts();
        const overlay = useOverlay();

        const money = createResource(() => true, () => client.admin.marketsMoney(), { name: 'admin.markets.money' });
        const [operatorText, setOperatorText] = createSignal('');
        const [operatorTold, setOperatorTold] = createSignal(null as string | null);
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
        const operator = createMemo(() =>
        {
            const openNow = open();
            return openNow === null ? '' : shortAddress(openNow.operator.address);
        });
        const lost = createMemo(() =>
        {
            const openNow = open();
            return openNow !== null && !openNow.operator.allowed;
        });
        const named = createMemo(() =>
        {
            const openNow = open();
            return openNow !== null && openNow.operator.named.toLowerCase() !== openNow.operator.address.toLowerCase();
        });
        const namedWords = createMemo(() =>
        {
            const openNow = open();
            return openNow === null
                ? ''
                : locale.t('admin.marketsMoney.operatorNamed', { address: shortAddress(openNow.operator.named) });
        });
        const mayChange = createMemo(() => may(session.account()?.staff ?? null, 'wallet') && (open()?.owner ?? false));
        const typed = (value: string) =>
        {
            setOperatorText.set(value);
            setOperatorTold.set(null);
        };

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

        const change = async () =>
        {
            const address = operatorText().trim();

            if (!/^0x[0-9a-fA-F]{40}$/.test(address))
            {
                setOperatorTold.set(locale.t('admin.marketsMoney.operatorBad'));
                return;
            }

            const yes = await overlay.open(
                ConfirmSheet,
                {
                    title: locale.t('admin.marketsMoney.operatorAsk', { address: shortAddress(address) }),
                    lead: locale.t('admin.marketsMoney.operatorAskLead'),
                    confirm: locale.t('admin.marketsMoney.operatorSend'),
                    cancel: locale.t('admin.marketsMoney.operatorNo'),
                    destructive: true
                },
                { label: locale.t('admin.marketsMoney.operator') }
            ).closed === true;

            if (yes && await act(() => client.admin.marketsOperator({ input: { address } }), locale.t('admin.marketsMoney.operatorDone', { address: shortAddress(address) })))
            {
                setOperatorText.set('');
            }
        };

        return h('section',
            { class: 'flex flex-col gap-4 pt-8', 'aria-labelledby': 'admin-markets-money', 'data-markets-money': true },
            h('div', { class: 'flex flex-col gap-1' },
                h('h2', { id: 'admin-markets-money', class: 'title text-ui-2xl text-text' },
                    () => locale.t('admin.marketsMoney.title')
                ),
                h('p', { class: 'text-ui-md text-muted' }, () => locale.t('admin.marketsMoney.lead'))
            ),
            Show({ get when() { return waiting(); }, children: () => Skeleton({ get lines() { return 2; } }) }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({
                    get error() { return trouble(); },
                    get title() { return locale.t('admin.marketsMoney.failed'); },
                    onRetry: () => void money.refetch()
                })
            }),
            Show({ get when() { return off(); }, children: () => FeatureOff({ feature: 'markets' }) }),
            Show({
                get when() { return shown(); },
                children: () => Panel({
                    pad: 'md',
                    stack: 'sm',
                    children: () => [
                        h('h3', { class: 'text-ui-md font-semibold text-text' },
                            () => locale.t('admin.marketsMoney.operator')
                        ),
                        h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('admin.marketsMoney.operatorLead')),
                        h('p', { class: 'truncate text-ui-sm text-text', dir: 'ltr', 'data-operator': true },
                            () => operator()
                        ),
                        Show({
                            get when() { return lost(); },
                            children: () => h('p', { class: 'text-ui-sm font-semibold text-danger', role: 'alert', 'data-lost': true },
                                () => locale.t('admin.marketsMoney.operatorLost')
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
                            fallback: () => h('p', { class: 'text-ui-sm text-muted', 'data-role': 'owner-only' },
                                () => locale.t('admin.marketsMoney.ownerOnly')
                            ),
                            children: () => Field({
                                id: 'admin-markets-operator',
                                get label() { return locale.t('admin.marketsMoney.operatorLabel'); },
                                get hint() { return locale.t('admin.marketsMoney.operatorHint'); },
                                get error() { return operatorTold(); },
                                children: () => h('div', { class: 'flex flex-wrap items-center gap-2' },
                                    Input({
                                        id: 'admin-markets-operator',
                                        class: 'min-w-40 flex-1',
                                        get value() { return operatorText(); },
                                        autocomplete: 'off',
                                        enterkeyhint: 'send',
                                        get invalid() { return operatorTold() !== null; },
                                        get describedBy()
                                        {
                                            return operatorTold() !== null
                                                ? 'admin-markets-operator-error'
                                                : 'admin-markets-operator-hint';
                                        },
                                        get onInput() { return typed; },
                                        onEnter: () => void change()
                                    }),
                                    Button({
                                        variant: 'outline',
                                        get loading() { return vaults.busy(); },
                                        onClick: () => void change(),
                                        children: () => locale.t('admin.marketsMoney.operatorSend')
                                    })
                                )
                            })
                        })
                    ]
                })
            })
        );
    });
}
