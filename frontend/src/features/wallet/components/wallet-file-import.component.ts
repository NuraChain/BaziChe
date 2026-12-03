import { createSignal, createMemo, h, Show, componentScope } from 'azerothjs';

import { WalletFileError, walletFileAddress, walletFileText, openWalletFile } from '../lib/browser-wallet.ts';
import { shortAddress } from '../lib/wallet.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Button from '../../../shared/ui/button.ts';
import Field from '../../../shared/ui/field.ts';
import Input from '../../../shared/ui/input.ts';

/** An account file is a few hundred bytes, zipped or not; anything far bigger is not one, and is not read. */
const FILE_MOST = 16 * 1024;

/**
 * Takes an account file back: the archive `sealAccountFile` wrote (or a wallet file from before it), and the password that locks it.
 *
 * The file is read and its address shown before the password is asked for, so somebody holding
 * three files can see which one they chose. The key it opens goes to `onOpened` and nowhere else;
 * the caller signs in with it.
 */
export default function WalletFileImport(props: { idPrefix: string; onOpened: (secret: string) => Promise<void>; replaces?: boolean })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const [text, setText] = createSignal('');
        const [address, setAddress] = createSignal('');
        const [password, setPassword] = createSignal('');
        const [busy, setBusy] = createSignal(false);
        const [refusal, setRefusal] = createSignal(null as MessageKey | null);
        let chooser: HTMLInputElement | null = null;
        const chosen = createMemo(() => address() !== '');
        const refusalWords = createMemo(() =>
        {
            const refusalNow = refusal();
            return refusalNow === null ? null : locale.t(refusalNow);
        });
        const choose = async (file: File | undefined) =>
        {
            setRefusal.set(null);
            setText.set('');
            setAddress.set('');

            if (file === undefined)
            {
                return;
            }

            const read = file.size > FILE_MOST ? '' : await file.arrayBuffer().then((data) => walletFileText(new Uint8Array(data))).catch(() => '');
            const found = walletFileAddress(read);

            if (found === null)
            {
                setRefusal.set('browserWallet.error.notAFile');
                return;
            }

            setText.set(read);
            setAddress.set(found);
        };

        const open = async () =>
        {
            if (!chosen() || busy())
            {
                return;
            }

            setBusy.set(true);
            setRefusal.set(null);

            try
            {
                await props.onOpened(await openWalletFile(text(), password()));
            }
            catch (error)
            {
                setRefusal.set(error instanceof WalletFileError
                    ? error.why === 'wrong-password' ? 'browserWallet.error.wrongPassword' : 'browserWallet.error.notAFile'
                    : 'wallet.error.unknown');
            }
            finally
            {
                setBusy.set(false);
            }
        };

        return h('div', { class: 'flex flex-col gap-3', 'data-wallet-import': true },
            h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('browserWallet.importLead')),
            Show({
                get when() { return props.replaces === true; },
                children: () => h('p', { class: 'text-ui-xs text-faint' },
                    () => locale.t('browserWallet.importReplaces')
                )
            }),
            Field({
                get id() { return `${ props.idPrefix }-file`; },
                get label() { return locale.t('browserWallet.file'); },
                get error() { return chosen() ? null : refusalWords(); },
                children: () => h('div', { class: 'flex flex-wrap items-center gap-3' },
                    h('input',
                        {
                            type: 'file',
                            accept: '.zip,application/zip,application/x-zip-compressed',
                            class: 'sr-only',
                            tabindex: '-1',
                            id: () => `${ props.idPrefix }-file`,
                            ref: (element: HTMLInputElement) => chooser = element,
                            onChange: (event: Event) =>
                            {
                                const input = event.currentTarget as HTMLInputElement;
                                void choose(input.files?.[0]);
                                input.value = '';
                            }
                        }
                    ),
                    Button({
                        variant: 'outline',
                        size: 'sm',
                        leading: 'file',
                        get disabled() { return busy(); },
                        onClick: () => chooser?.click(),
                        children: () => locale.t('browserWallet.fileChoose')
                    }),
                    Show({
                        get when() { return chosen(); },
                        children: () => h('code', { class: 'tally text-ui-sm text-muted' },
                            () => locale.t('browserWallet.fileOf', { address: shortAddress(address()) })
                        )
                    })
                )
            }),
            Show({
                get when() { return chosen(); },
                children: () => h('div', { class: 'flex flex-col gap-3' },
                    Field({
                        get id() { return `${ props.idPrefix }-password`; },
                        get label() { return locale.t('browserWallet.password'); },
                        get error() { return refusalWords(); },
                        children: () => Input({
                            get id() { return `${ props.idPrefix }-password`; },
                            type: 'password',
                            autocomplete: 'current-password',
                            get value() { return password(); },
                            get invalid() { return refusal() !== null; },
                            onInput: (value) =>
                            {
                                setPassword.set(value);
                                setRefusal.set(null);
                            },
                            onEnter: () => void open()
                        })
                    }),
                    Button({
                        variant: 'primary',
                        leading: 'key',
                        get loading() { return busy(); },
                        get disabled() { return password() === ''; },
                        onClick: () => void open(),
                        children: () => locale.t('browserWallet.importGo')
                    })
                )
            })
        );
    });
}
