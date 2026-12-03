import { componentScope, createMemo, createSignal, Show } from 'azerothjs';

import { NURA_CHAIN } from '../../wallet/data/chain.ts';
import { openWalletFile, WalletFileError, walletFileAddress, walletFileText } from '../../wallet/lib/browser-wallet.ts';
import { shortAddress, type WalletFailure } from '../../wallet/lib/wallet.ts';
import type { MessageKey } from '../../../locales/en.ts';
import '../../../locales/wallet-catalogue.ts';
import '../../../shared/icons/all.ts';
import { useAccount } from '../stores/account.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useWallet } from '../../wallet/stores/wallet.store.ts';
import SuspendedNotice from './suspended-notice.component.ts';
import Action from '../../../shared/ui/action.ts';
import Alert from '../../../shared/ui/alert.ts';
import Modal from '../../../shared/ui/modal.ts';
import Stack from '../../../shared/ui/stack.ts';
import TextField from '../../../shared/ui/text-field.ts';

const ERRORS: Record<WalletFailure, MessageKey> = {
    'no-wallet': 'wallet.error.noWallet',
    'rejected': 'wallet.error.rejected',
    'unauthorized': 'wallet.error.unauthorized',
    'pending': 'wallet.error.pending',
    'chain': 'wallet.error.chain',
    'unavailable': 'wallet.error.unavailable',
    'busy': 'wallet.error.busy',
    'suspended': 'wallet.error.suspended',
    'funds': 'wallet.error.funds',
    'unknown': 'wallet.error.unknown'
};

/** An account file is a few hundred bytes, zipped or not; anything far bigger is not one, and is not read. */
const FILE_MOST = 16 * 1024;

/** What the file chooser takes: the account file settings exports. */
const ACCEPT = '.zip,application/zip,application/x-zip-compressed';

/**
 * The way back into an account: its password, and its file.
 *
 * The account file is the ZIP that settings exports (`sealAccountFile`), locked with a password.
 * With the password typed, choosing the file signs this browser in as that account at once; a file
 * chosen first shows whose it is, and Enter in the password opens it. A refusal (the wrong password,
 * or a file that is not an account file) is said under the password.
 *
 * It is a `shared/ui` composition like the onboarding it opens from, in the same daisyUI theme:
 * no element and no class of its own (the UI layer rule in `frontend-ui`).
 *
 * `navigate` arrives as a prop rather than from `useNavigate()`, because the page that opens it
 * fetches it on demand, and the one function is all of the router it needs.
 */
export default function ConnectDialog(props: { close: () => void; navigate: (to: string) => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const wallet = useWallet();
        const account = useAccount();
        const [password, setPassword] = createSignal('');
        const [text, setText] = createSignal('');
        const [address, setAddress] = createSignal('');
        const [busy, setBusy] = createSignal(false);
        const [refusal, setRefusal] = createSignal<MessageKey | null>(null);
        const chosen = createMemo(() => address() !== '');
        const failure = createMemo(() => wallet.failure());

        const open = async () =>
        {
            if (!chosen() || password() === '' || busy())
            {
                return;
            }

            setBusy.set(true);
            setRefusal.set(null);

            try
            {
                const established = await wallet.connectInBrowser(await openWalletFile(text(), password()));

                if (established !== null)
                {
                    account.adoptWallet(established);
                    props.navigate('/app');
                }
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

        const pick = async (file: File) =>
        {
            setRefusal.set(null);
            setText.set('');
            setAddress.set('');

            const read = file.size > FILE_MOST
                ? ''
                : await file.arrayBuffer().then((data) => walletFileText(new Uint8Array(data))).catch(() => '');
            const found = walletFileAddress(read);

            if (found === null)
            {
                setRefusal.set('browserWallet.error.notAFile');
                return;
            }

            setText.set(read);
            setAddress.set(found);
            await open();
        };

        return Modal({
            get title() { return locale.t('wallet.choose'); },
            get closeLabel() { return locale.t('wallet.chooseClose'); },
            get locked() { return busy(); },
            onClose: () => props.close(),
            children: Stack({
                gap: 4,
                children: [
                    TextField({
                        id: 'load-password',
                        type: 'password',
                        quietLabel: true,
                        icon: 'key',
                        get label() { return locale.t('browserWallet.password'); },
                        get placeholder() { return locale.t('browserWallet.password'); },
                        get error() { const said = refusal(); return said === null ? '' : locale.t(said); },
                        get value() { return password(); },
                        onInput: (value) =>
                        {
                            setPassword.set(value);
                            setRefusal.set(null);
                        },
                        onEnter: () => void open(),
                        autocomplete: 'current-password',
                        enterkeyhint: 'go'
                    }),

                    Action({
                        look: 'primary',
                        size: 'lg',
                        block: true,
                        icon: 'file',
                        get busy() { return busy(); },
                        pick: { accept: ACCEPT, onFile: (file) => void pick(file) },
                        children: () => chosen()
                            ? locale.t('browserWallet.fileOf', { address: shortAddress(address()) })
                            : locale.t('browserWallet.fileChoose')
                    }),

                    Alert({
                        look: 'box',
                        get show() { return failure() !== null; },
                        get text() { const now = failure(); return now === null ? '' : locale.t(ERRORS[now], { chain: NURA_CHAIN.name }); }
                    }),

                    Show({
                        get when() { return wallet.suspension(); },
                        children: (held) => SuspendedNotice({ get held() { return held(); } })
                    })
                ]
            })
        });
    });
}
