import { createMemo, createSignal, h, Show, componentScope } from 'azerothjs';

import type { Account } from '../../../shared/api/api.ts';
import { browserAddress, heldBrowserKey } from '../lib/browser-wallet.ts';
import { shortAddress } from '../lib/wallet.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useWallet } from '../stores/wallet.store.ts';
import Button from '../../../shared/ui/button.component.ts';
import { PANEL_TONE } from '../../../shared/ui/variants.ts';
import WalletFileImport from './wallet-file-import.component.ts';

/**
 * The way in for somebody with no wallet app: a wallet this browser makes and keeps the key to.
 *
 * It is a whole wallet on NuraChain, the same member as one from an extension. A browser that
 * already holds a key says whose, so "continue" is plainly the same account as last time; and a
 * file exported from settings brings one from another device.
 */
export default function BrowserWalletPanel(props: { onConnected: (account: Account) => void; idPrefix?: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const wallet = useWallet();
        const prefix = createMemo(() => props.idPrefix ?? 'sign-in-browser');
        const [held, setHeld] = createSignal(heldBrowserKey());
        const [importing, setImporting] = createSignal(false);
        const [going, setGoing] = createSignal(false);
        const busy = createMemo(() => going() || wallet.status() === 'connecting' || wallet.status() === 'signing');
        const label = createMemo(() => { const heldNow = held(); return heldNow === null
            ? locale.t('browserWallet.continue')
            : locale.t('browserWallet.resume', { address: shortAddress(browserAddress(heldNow)) }); });
        const go = async (secret?: string) =>
        {
            setGoing.set(true);

            try
            {
                const account = await wallet.connectInBrowser(secret);

                if (account !== null)
                {
                    props.onConnected(account);
                }
            }
            finally
            {
                setGoing.set(false);
                setHeld.set(heldBrowserKey());
            }
        };

        return h('section',
            {
                'data-browser-wallet': true,
                class: () => `relative flex flex-col gap-3 rounded-panel p-5 sm:p-6 ${ PANEL_TONE.field }`,
                'aria-labelledby': () => `${ prefix() }-heading`
            },
            h('h2', { class: 'text-ui-md font-semibold text-text', id: () => `${ prefix() }-heading` },
                () => locale.t('browserWallet.title')
            ),
            h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('browserWallet.lead')),
            Button({
                variant: 'outline',
                size: 'lg',
                block: true,
                leading: 'me',
                get loading() { return busy(); },
                onClick: () => void go(),
                children: () => label()
            }),
            Show({
                get when() { return importing(); },
                fallback: () => h('button',
                    {
                        type: 'button',
                        class: 'self-start text-ui-sm font-semibold text-accent hover:underline',
                        onClick: () => setImporting.set(true)
                    },
                    () => locale.t('browserWallet.import')
                ),
                children: () => WalletFileImport({
                    get idPrefix() { return prefix(); },
                    get replaces() { return held() !== null; },
                    onOpened: (secret) => go(secret)
                })
            })
        );
    });
}
