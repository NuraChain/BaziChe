import { componentScope, createMemo, createSignal, onMount, Show } from 'azerothjs';

import { NURA_CHAIN } from '../../wallet/data/chain.ts';
import { openWalletFile, privateKeyOf, WalletFileError, walletFileAddress, walletFileText } from '../../wallet/lib/browser-wallet.ts';
import { announcedWallets, discoverWallets, NURA_RDNS, shortAddress, type AnnouncedWallet, type WalletFailure } from '../../wallet/lib/wallet.ts';
import { PHRASE_WORDS, phraseKey } from '../../wallet/lib/wallet-phrase.ts';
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
import PhraseField from '../../../shared/ui/phrase-field.ts';
import Stack from '../../../shared/ui/stack.ts';
import Tabs from '../../../shared/ui/tabs.ts';
import type { IconName } from '../../../shared/icons/registry.ts';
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

/** The ways back in, each a tab: by the wallet's words, its file, its private key, or a wallet app. */
type Way = 'phrase' | 'file' | 'key' | 'connect';

const WAYS: { id: Way; label: MessageKey; icon: IconName }[] = [
    { id: 'phrase', label: 'wallet.loadPhrase', icon: 'wallet' },
    { id: 'file', label: 'wallet.loadFile', icon: 'file' },
    { id: 'key', label: 'wallet.loadKey', icon: 'key' },
    { id: 'connect', label: 'wallet.loadConnect', icon: 'share' }
];

/**
 * The wallet apps offered by name. A product name is not translated: MetaMask is MetaMask in Persian
 * too. `site` is where to get one this browser does not have; Nura Wallet's lists every platform.
 */
const APPS = [
    { rdns: NURA_RDNS, name: 'Nura Wallet', site: 'https://nurachain.net' },
    { rdns: 'io.metamask', name: 'MetaMask', site: 'https://metamask.io/download/' },
    { rdns: 'com.trustwallet.app', name: 'Trust Wallet', site: 'https://trustwallet.com/download' }
] as const;

/**
 * The way back into an account, four ways, a tab each, shown as its icon: the wallet's 12-word
 * phrase, the account file and its password, the wallet's private key, or a wallet app in this
 * browser (Nura Wallet, MetaMask, Trust Wallet) that signs in as itself.
 *
 * A phrase or a key becomes this browser's own wallet; a wallet app stays the wallet, and is asked
 * for its account as the app always asks (`wallet.connect`). An app this browser does not have opens
 * the page to get it.
 *
 * The phrase is the one a wallet app shows (`lib/wallet-phrase.ts`), so an account kept in MetaMask
 * and the like comes in as the same address. The account file is the ZIP that settings exports (`sealAccountFile`), locked with a password.
 * With the password typed, choosing the file signs this browser in as that account at once; a file
 * chosen first shows whose it is, and Enter in the password opens it. A refusal (the wrong password,
 * or a file that is not an account file) is said under the password.
 *
 * It is a `shared/ui` composition like the onboarding it opens from: no element and no class of its own (the UI layer rule in `frontend-ui`).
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
        const [way, setWay] = createSignal<Way>('file');
        const [key, setKey] = createSignal('');
        const [keyRefusal, setKeyRefusal] = createSignal<MessageKey | null>(null);
        const [present, setPresent] = createSignal<AnnouncedWallet[]>([]);
        const [reaching, setReaching] = createSignal('');

        // The wallet apps in this browser announce themselves (EIP-6963), some a moment after the page asks.
        onMount(() =>
        {
            setPresent.set(announcedWallets());

            return discoverWallets(() => setPresent.set(announcedWallets()));
        });

        /** The app announced under `rdns`, or a variant of it (MetaMask Flask is `io.metamask.flask`). */
        const found = (rdns: string) => present().find((one) => one.rdns === rdns || one.rdns.startsWith(`${ rdns }.`));
        const [words, setWords] = createSignal<string[]>(Array.from({ length: PHRASE_WORDS }, () => ''));
        const [phraseRefusal, setPhraseRefusal] = createSignal<MessageKey | null>(null);
        const chosen = createMemo(() => address() !== '');
        const failure = createMemo(() => wallet.failure());

        /** Signs this browser in with the key either way found, and goes on into the app. */
        const signIn = async (secret: string) =>
        {
            const established = await wallet.connectInBrowser(secret);

            if (established !== null)
            {
                account.adoptWallet(established);
                props.navigate('/app');
            }
        };

        const recall = async () =>
        {
            if (busy())
            {
                return;
            }

            setBusy.set(true);
            setPhraseRefusal.set(null);

            try
            {
                const secret = await phraseKey(words());

                if (secret === null)
                {
                    setPhraseRefusal.set('browserWallet.error.notAPhrase');
                    return;
                }

                await signIn(secret);
            }
            catch
            {
                setPhraseRefusal.set('wallet.error.unknown');
            }
            finally
            {
                setBusy.set(false);
            }
        };

        const enterKey = async () =>
        {
            if (busy())
            {
                return;
            }

            const secret = privateKeyOf(key());

            if (secret === null)
            {
                setKeyRefusal.set('browserWallet.error.notAKey');
                return;
            }

            setBusy.set(true);
            setKeyRefusal.set(null);

            try
            {
                await signIn(secret);
            }
            catch
            {
                setKeyRefusal.set('wallet.error.unknown');
            }
            finally
            {
                setBusy.set(false);
            }
        };

        /** Signs in through a wallet app, or opens the page to get it when this browser has none. */
        const reach = async (app: typeof APPS[number]) =>
        {
            const there = found(app.rdns);

            if (there === undefined)
            {
                window.open(app.site, '_blank', 'noopener,noreferrer');
                return;
            }

            if (busy())
            {
                return;
            }

            setBusy.set(true);
            setReaching.set(app.rdns);

            try
            {
                wallet.adopt(there.provider);
                const established = await wallet.connect();

                if (established !== null)
                {
                    account.adoptWallet(established);
                    props.navigate('/app');
                }
            }
            finally
            {
                setBusy.set(false);
                setReaching.set('');
            }
        };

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
                await signIn(await openWalletFile(text(), password()));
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
                    Tabs({
                        look: 'box',
                        get label() { return locale.t('wallet.loadWays'); },
                        get items() { return WAYS.map((one) => ({ id: one.id, label: locale.t(one.label), icon: one.icon })); },
                        get value() { return way(); },
                        onChange: (id) => setWay.set(WAYS.find((one) => one.id === id)?.id ?? 'file')
                    }),

                    Show({
                        get when() { return way() === 'key'; },
                        children: () => Stack({
                            gap: 4,
                            children: [
                                TextField({
                                    id: 'load-key',
                                    type: 'password',
                                    quietLabel: true,
                                    icon: 'key',
                                    get label() { return locale.t('browserWallet.privateKey'); },
                                    get placeholder() { return locale.t('browserWallet.privateKey'); },
                                    get error() { const said = keyRefusal(); return said === null ? '' : locale.t(said); },
                                    get value() { return key(); },
                                    onInput: (value) =>
                                    {
                                        setKey.set(value);
                                        setKeyRefusal.set(null);
                                    },
                                    onEnter: () => void enterKey(),
                                    autocomplete: 'off',
                                    enterkeyhint: 'go'
                                }),
                                Action({
                                    look: 'primary',
                                    size: 'lg',
                                    block: true,
                                    icon: 'key',
                                    get busy() { return busy(); },
                                    onClick: () => void enterKey(),
                                    children: () => locale.t('browserWallet.phraseGo')
                                })
                            ]
                        })
                    }),

                    Show({
                        get when() { return way() === 'connect'; },
                        children: () => Stack({
                            gap: 2,
                            children: APPS.map((app) => Action({
                                look: 'ghost',
                                size: 'lg',
                                block: true,
                                icon: 'wallet',
                                get busy() { return reaching() === app.rdns; },
                                get disabled() { return busy() && reaching() !== app.rdns; },
                                onClick: () => void reach(app),
                                children: () => found(app.rdns) === undefined
                                    ? locale.t('wallet.getApp', { name: app.name })
                                    : locale.t('wallet.connectTo', { name: app.name })
                            }))
                        })
                    }),

                    Show({
                        get when() { return way() === 'phrase'; },
                        children: () => Stack({
                            gap: 4,
                            children: [
                                PhraseField({
                                    id: 'load-phrase',
                                    get legend() { return locale.t('browserWallet.phrase'); },
                                    wordLabel: (number) => locale.t('browserWallet.phraseWord', { number }),
                                    get words() { return words(); },
                                    get error() { const said = phraseRefusal(); return said === null ? '' : locale.t(said); },
                                    onChange: (next) =>
                                    {
                                        setWords.set(next);
                                        setPhraseRefusal.set(null);
                                    },
                                    onEnter: () => void recall()
                                }),
                                Action({
                                    look: 'primary',
                                    size: 'lg',
                                    block: true,
                                    icon: 'key',
                                    get busy() { return busy(); },
                                    onClick: () => void recall(),
                                    children: () => locale.t('browserWallet.phraseGo')
                                })
                            ]
                        })
                    }),

                    Show({
                        get when() { return way() === 'file'; },
                        children: () => Stack({
                            gap: 4,
                            children: [
                                TextField({
                                    id: 'load-password',
                                    type: 'password',
                                    icon: 'key',
                                    get label() { return locale.t('browserWallet.filePassword'); },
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
                                })
                            ]
                        })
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
