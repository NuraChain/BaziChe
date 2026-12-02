import { useHead, useNavigate, useQuery, type MountNode, createMemo, onMount, createSignal, h, Show, componentScope } from 'azerothjs';

import '../../../shared/icons/all.ts';
import type { SignedOutWhy } from '../components/sign-out.ts';
import BrowserWalletPanel from '../../wallet/components/browser-wallet-panel.component.ts';
import WalletPanel from '../../wallet/components/wallet-panel.component.ts';
import SiteFooter from '../components/site-footer.component.ts';
import SiteHeader from '../components/site-header.component.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import '../../../locales/app-catalogue.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { safeNext } from '../lib/guards.ts';
import { useAccount } from '../stores/account.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useWallet } from '../../wallet/stores/wallet.store.ts';

const WHY: Record<SignedOutWhy, MessageKey> = { ended: 'wallet.ended', wallet: 'wallet.left' };

const whyOf = (value: unknown) => (typeof value === 'string' && Object.hasOwn(WHY, value) ? WHY[value as SignedOutWhy] : null);

export default function SignInPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const account = useAccount();
        const wallet = useWallet();
        const query = useQuery();
        const { navigate } = useNavigate();
        const why = createMemo(() => whyOf(query().why));
        useHead({ title: () => `${ locale.t('wallet.title') } · ${ locale.t('app.title') }` });
        onMount(() => {
            return wallet.start();
        });
        const leave = () =>
        {
            navigate(safeNext(query().next), { replace: true });
        };

        /**
         * The wallet chooser, on the page that IS the connect surface.
         *
         * `WalletPanel` connects to whichever provider EIP-6963 put first, which is the right default
         * and the wrong only option: somebody with both MetaMask and Trust Wallet installed had no way
         * to say which one, and somebody with neither was told to install MetaMask specifically.
         *
         * Held in a plain `let` with a separate boolean, because a setter treats a bare function as an
         * updater - assigning a component into a signal CALLS it with the previous value.
         */
        let Chooser: ((props: { close: () => void; navigate: (to: string) => void }) => MountNode) | null = null;
        const [chooserOpen, setChooserOpen] = createSignal(false);
        const [chooserLoaded, setChooserLoaded] = createSignal(false);
        const openChooser = () =>
        {
            setChooserOpen.set(true);
            if (chooserLoaded())
            {
                return;
            }
            void import('../components/connect-dialog.component.ts').then((module) =>
            {
                Chooser = module.default;
                setChooserLoaded.set(true);
            });
        };

        return h('div',
            {
                class: '[--page-pad:max(1rem,env(safe-area-inset-left),env(safe-area-inset-right))] sm:[--page-pad:max(1.5rem,env(safe-area-inset-left),env(safe-area-inset-right))] lg:[--page-pad:max(2rem,env(safe-area-inset-left),env(safe-area-inset-right))] relative flex min-h-dvh flex-col overflow-hidden bg-void text-text'
            },
            h('div',
                {
                    class: 'pointer-events-none absolute -top-40 start-1/2 h-[32rem] w-[32rem] -translate-x-1/2 rounded-full bg-accent/15 blur-3xl',
                    'aria-hidden': 'true'
                }
            ),
            h('div',
                {
                    class: 'pointer-events-none absolute -bottom-48 -end-24 h-[26rem] w-[26rem] rounded-full bg-live/10 blur-3xl',
                    'aria-hidden': 'true'
                }
            ),
            SiteHeader({ get cta() { return false; } }),
            h('main',
                {
                    id: 'main',
                    class: 'page-pad safe-b relative mx-auto flex w-full max-w-[40rem] flex-1 flex-col pb-12 pt-24 sm:pt-28'
                },
                h('h1', { class: 'sr-only' }, () => locale.t('wallet.title')),
                Show({
                    get when() { return why(); },
                    children: (said) => h('p',
                        {
                            class: 'relative mb-5 flex items-start gap-2 rounded-tile bg-accent/10 p-3 text-ui-sm text-text',
                            role: 'status',
                            'data-signed-out': true
                        },
                        Icon({ name: 'info', get size() { return 16; }, class: 'mt-0.5 shrink-0 text-accent' }),
                        h('span', {}, () => locale.t(said()))
                    )
                }),
                WalletPanel({
                    onConnected: (established) =>
                    {
                        account.adoptWallet(established);
                        leave();
                    },
                    get onChoose() { return openChooser; }
                }),
                h('p',
                    {
                        class: 'my-4 text-center text-ui-xs font-semibold uppercase tracking-wide text-faint',
                        'aria-hidden': 'true'
                    },
                    () => locale.t('browserWallet.or')
                ),
                BrowserWalletPanel({
                    onConnected: (established) =>
                    {
                        account.adoptWallet(established);
                        leave();
                    }
                }),
                Show({
                    get when() { return chooserOpen() && chooserLoaded(); },
                    children: () => Chooser!({ close: () => setChooserOpen.set(false), navigate: () => leave() })
                })
            ),
            SiteFooter()
        );
    });
}
