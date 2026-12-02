import { createSignal, createMemo, h, Show, componentScope } from 'azerothjs';

import Button from '../../../shared/ui/button.component.ts';
import Field from '../../../shared/ui/field.component.ts';
import Input from '../../../shared/ui/input.component.ts';
import Panel from '../../../shared/ui/panel.component.ts';
import Segmented from '../../../shared/ui/segmented.component.ts';
import { parseNura, typedNura } from '../lib/nura.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { useVault } from '../stores/vault.store.ts';

export type Deposits = 'open' | 'paused' | 'none';

const RESERVE = 10n ** 16n;

export default function VaultMove(props: { free: string; wallet: string; deposits: Deposits })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const vaults = useVault();
        const toasts = useToasts();
        const [mode, setMode] = createSignal('in');
        const [amount, setAmount] = createSignal('');
        const [said, setSaid] = createSignal(null as MessageKey | null);
        const choosing = createMemo(() => props.deposits !== 'none');
        const inward = createMemo(() => choosing() && mode() === 'in');
        const shut = createMemo(() => inward() && props.deposits === 'paused');
        const wrong = createMemo(() => said() !== null);
        const told = createMemo(() =>
        {
            const saidNow = said();
            return saidNow === null ? null : locale.t(saidNow);
        });
        const most = () =>
        {
            if (!inward())
            {
                return BigInt(props.free);
            }

            const held = BigInt(props.wallet);

            return held > RESERVE ? held - RESERVE : 0n;
        };

        const fill = () =>
        {
            const all = most();

            setAmount.set(all > 0n ? typedNura(all) : '');
            setSaid.set(null);
        };

        const send = async () =>
        {
            if (shut())
            {
                return;
            }

            const wei = parseNura(amount());

            if (wei === null)
            {
                setSaid.set('vault.amountBad');
                return;
            }

            setSaid.set(null);

            const answer = inward() ? await vaults.deposit(wei) : await vaults.withdraw(wei);

            if (answer === null)
            {
                toasts.show({ kind: 'success', text: locale.t(inward() ? 'vault.deposited' : 'vault.withdrawn') });
                setAmount.set('');
                return;
            }

            setSaid.set(answer);
        };

        const turn = (id: string) =>
        {
            setMode.set(id);
            setSaid.set(null);
        };

        const typed = (value: string) =>
        {
            setAmount.set(value);
            setSaid.set(null);
        };

        return Panel({
            section: true,
            stack: 'md',
            labelledBy: 'vault-move',
            children: () => [
                h('h2', { id: 'vault-move', class: 'text-ui-lg font-semibold text-text' }, () => locale.t('vault.move')),
                Show({
                    get when() { return choosing(); },
                    children: () => Segmented({
                        block: true,
                        get label() { return locale.t('vault.move'); },
                        get value() { return mode(); },
                        get items()
                        {
                            return [
                                { id: 'in', label: locale.t('vault.in') },
                                { id: 'out', label: locale.t('vault.out') }
                            ];
                        },
                        get onChange() { return turn; }
                    })
                }),
                Field({
                    id: 'vault-amount',
                    get label() { return locale.t('vault.amount'); },
                    get hint() { return locale.t('vault.amountHint'); },
                    get error() { return told(); },
                    children: () => h('div', { class: 'flex items-center gap-2' },
                        Input({
                            id: 'vault-amount',
                            class: 'min-w-0 flex-1',
                            get value() { return amount(); },
                            inputmode: 'decimal',
                            autocomplete: 'off',
                            enterkeyhint: 'send',
                            get invalid() { return wrong(); },
                            get describedBy() { return wrong() ? 'vault-amount-error' : 'vault-amount-hint'; },
                            get onInput() { return typed; },
                            onEnter: () => void send()
                        }),
                        Button({
                            variant: 'outline',
                            get onClick() { return fill; },
                            children: () => locale.t('vault.max')
                        })
                    )
                }),
                Show({
                    get when() { return shut(); },
                    children: () => h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('vault.depositsShut'))
                }),
                Button({
                    variant: 'primary',
                    block: true,
                    get loading() { return vaults.busy(); },
                    get disabled() { return shut(); },
                    onClick: () => void send(),
                    children: () => inward() ? locale.t('vault.send.in') : locale.t('vault.send.out')
                })
            ]
        });
    });
}
