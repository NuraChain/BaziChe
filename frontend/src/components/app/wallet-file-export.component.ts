import { createSignal, createMemo, h, Show, componentScope } from 'azerothjs';

import Icon from '../../shared/icons/icon.component.ts';
import { browserAddress, walletFileName, heldBrowserKey, sealWalletFile } from '../../lib/browser-wallet.ts';
import { leaveReach } from '../../features/notifications/lib/push.ts';
import type { MessageKey } from '../../locales/en.ts';
import { useAccount } from '../../features/account/stores/account.store.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import { useSession } from '../../features/account/stores/session.store.ts';
import { useToasts } from '../../stores/toasts.store.ts';
import { useWallet } from '../../stores/wallet.store.ts';
import Button from '../../shared/ui/button.component.ts';
import Field from '../../shared/ui/field.component.ts';
import Input from '../../shared/ui/input.component.ts';
import WalletFileImport from './wallet-file-import.component.ts';

/** Long enough that the file is not opened by guessing, short enough to type on a phone. */
const PASSWORD_LEAST = 8;

/**
 * The browser wallet, in settings: what it is, the file to keep its key in, and a file to switch to.
 *
 * The export is the only way its key survives a cleared browser, so it is here beside the rest
 * of what keeps an account safe rather than buried. It is locked with a password typed twice,
 * because a file with a mistyped password is a file that never opens.
 */
export default function WalletFileExport()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const account = useAccount();
        const wallet = useWallet();
        const toasts = useToasts();
        const [password, setPassword] = createSignal('');
        const [repeat, setRepeat] = createSignal('');
        const [tried, setTried] = createSignal(false);
        const [exporting, setExporting] = createSignal(false);
        const [importing, setImporting] = createSignal(false);
        const held = createMemo(() => (() =>
        {
            const key = heldBrowserKey();
            const mine = account.address();

            return key !== null && mine !== null && browserAddress(key) === mine.toLowerCase() ? key : null;
        })());
        const passwordKey = createMemo(() => ((): MessageKey | null =>
        {
            if (password().length < PASSWORD_LEAST)
            {
                return 'browserWallet.error.short';
            }
            return password() === repeat() ? null : 'browserWallet.error.mismatch';
        })());
        const passwordError = createMemo(() =>
        {
            const passwordKeyNow = passwordKey();
            return tried() && passwordKeyNow === 'browserWallet.error.short' ? locale.t(passwordKeyNow) : null;
        });
        const repeatError = createMemo(() =>
        {
            const passwordKeyNow = passwordKey();
            return tried() && passwordKeyNow === 'browserWallet.error.mismatch' ? locale.t(passwordKeyNow) : null;
        });
        const download = async () =>
        {
            setTried.set(true);

            if (held() === null || passwordKey() !== null || exporting())
            {
                return;
            }

            setExporting.set(true);

            try
            {
                const file = new Blob([await sealWalletFile(held()!, password())], { type: 'application/json' });
                const link = document.createElement('a');

                link.href = URL.createObjectURL(file);
                link.download = walletFileName(held()!);
                link.click();
                setTimeout(() => URL.revokeObjectURL(link.href), 0);

                setPassword.set('');
                setRepeat.set('');
                setTried.set(false);
                toasts.show({ kind: 'success', text: locale.t('browserWallet.exported') });
            }
            catch
            {
                toasts.show({ kind: 'error', text: locale.t('wallet.error.unknown') });
            }
            finally
            {
                setExporting.set(false);
            }
        };

        /** Another browser wallet, from its file: this session ends, and the page reloads signed in as that one. */
        const switchTo = async (secret: string) =>
        {
            wallet.disconnect();
            await leaveReach();
            await useSession().signOut();

            const signedIn = await wallet.connectInBrowser(secret);

            window.location.replace(signedIn === null ? '/sign-in' : '/app');
        };

        return h('div', { class: 'flex flex-col gap-5', 'data-wallet-export': true },
            h('div', { class: 'flex items-start gap-3' },
                h('span',
                    {
                        class: 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent'
                    },
                    Icon({ name: 'wallet', get size() { return 18; } })
                ),
                h('span', { class: 'flex min-w-0 flex-col gap-1' },
                    h('span', { class: 'text-ui-md font-semibold text-text' }, () => locale.t('browserWallet.title')),
                    h('span', { class: 'text-ui-sm text-muted' }, () => locale.t('browserWallet.settingsLead'))
                )
            ),
            h('div', { class: 'flex flex-col gap-3' },
                h('p', { class: 'label text-ui-sm text-text' }, () => locale.t('browserWallet.export')),
                Show({
                    get when() { return held() !== null; },
                    fallback: () => h('p', { class: 'text-ui-sm text-faint' },
                        () => locale.t('browserWallet.error.noKey')
                    ),
                    children: () => h('div', { class: 'flex flex-col gap-3' },
                        h('p', { class: 'text-ui-xs text-muted' }, () => locale.t('browserWallet.exportLead')),
                        h('div', { class: 'grid gap-3 @md:grid-cols-2' },
                            Field({
                                id: 'wallet-export-password',
                                get label() { return locale.t('browserWallet.password'); },
                                get error() { return passwordError(); },
                                children: () => Input({
                                    id: 'wallet-export-password',
                                    type: 'password',
                                    autocomplete: 'new-password',
                                    get value() { return password(); },
                                    get invalid() { return passwordError() !== null; },
                                    onInput: (value) => setPassword.set(value)
                                })
                            }),
                            Field({
                                id: 'wallet-export-repeat',
                                get label() { return locale.t('browserWallet.passwordRepeat'); },
                                get error() { return repeatError(); },
                                children: () => Input({
                                    id: 'wallet-export-repeat',
                                    type: 'password',
                                    autocomplete: 'new-password',
                                    get value() { return repeat(); },
                                    get invalid() { return repeatError() !== null; },
                                    onInput: (value) => setRepeat.set(value),
                                    onEnter: () => void download()
                                })
                            })
                        ),
                        Button({
                            variant: 'primary',
                            leading: 'download',
                            get loading() { return exporting(); },
                            class: 'self-start',
                            onClick: () => void download(),
                            children: () => locale.t('browserWallet.exportGo')
                        })
                    )
                })
            ),
            h('div', { class: 'flex flex-col gap-3' },
                h('p', { class: 'label text-ui-sm text-text' }, () => locale.t('browserWallet.import')),
                Show({
                    get when() { return importing(); },
                    fallback: () => Button({
                        variant: 'outline',
                        leading: 'file',
                        class: 'self-start',
                        onClick: () => setImporting.set(true),
                        children: () => locale.t('browserWallet.import')
                    }),
                    children: () => WalletFileImport({
                        idPrefix: 'settings-browser',
                        replaces: true,
                        get onOpened() { return switchTo; }
                    })
                })
            )
        );
    });
}
