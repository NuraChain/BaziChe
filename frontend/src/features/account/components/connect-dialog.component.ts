import { Portal, createSignal, onMount, createMemo, h, Show, componentScope } from 'azerothjs';

import { NURA_CHAIN } from '../../wallet/data/chain.ts';
import { focusQuietly, tabbables } from '../../../shared/lib/focus.ts';
import { heldBrowserKey } from '../../wallet/lib/browser-wallet.ts';
import type { WalletFailure } from '../../wallet/lib/wallet.ts';
import type { MessageKey } from '../../../locales/en.ts';
import '../../../locales/wallet-catalogue.ts';
import { useAccount } from '../stores/account.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useWallet } from '../../wallet/stores/wallet.store.ts';
import WalletFileImport from '../../wallet/components/wallet-file-import.component.ts';
import SuspendedNotice from './suspended-notice.component.ts';
import IconButton from '../../../shared/ui/icon-button.ts';
import { OVERLAY_HIDDEN, OVERLAY_PANEL, OVERLAY_SCRIM } from '../../../shared/ui/overlay-classes.ts';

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

/**
 * The way back into an account: its file, and nothing else.
 *
 * The account file is the ZIP that settings exports (`sealAccountFile`), locked with a password;
 * choosing it and typing the password signs this browser in as that account. Wallet apps and a
 * wallet made in the browser are not offered here: an account is brought back from its file.
 *
 * `navigate` arrives as a prop rather than from `useNavigate()`.
 *
 * This component is fetched on demand and rendered through a `<Portal>`, and the router context
 * does not reach it there - `useNavigate()` inside it throws "found no router". The shell that
 * opens it is a layout route and has the router, so it hands the one function down. Nothing about
 * the dialog needs the rest of the router.
 */
export default function ConnectDialog(props: { close: () => void; navigate: (to: string) => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const wallet = useWallet();
        const account = useAccount();
        const [leaving, setLeaving] = createSignal(false);
        const [entering, setEntering] = createSignal(true);
        const [busy, setBusy] = createSignal(false);
        let panel: HTMLElement | null = null;
        let returnTo: HTMLElement | null = null;

        // The closing transition animates transform AND opacity, so transitionend fires twice, and
        // the first one takes this component down - which leaves the second reading `props` off a
        // disposed instance. The callback is captured once, here, and fired at most once.
        const finish = props.close;
        let gone = false;

        const dismiss = () =>
        {
            if (busy())
            {
                return;
            }
            setLeaving.set(true);
        };
        onMount(() => {
            returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;

            let releasePage: (() => void) | null = null;

            const onKeyDown = (event: KeyboardEvent) =>
            {
                if (event.key === 'Escape')
                {
                    event.preventDefault();
                    dismiss();
                    return;
                }
                if (event.key !== 'Tab' || panel === null)
                {
                    return;
                }

                const controls = tabbables(panel);
                const first = controls[0] ?? panel;
                const last = controls.at(-1) ?? panel;
                const active = document.activeElement;
                const wrap = event.shiftKey ? active === panel || active === first : active === last;
                if (wrap || !panel.contains(active))
                {
                    event.preventDefault();
                    focusQuietly(event.shiftKey ? last : first);
                }
            };
            document.addEventListener('keydown', onKeyDown);

            const frame = requestAnimationFrame(() =>
            {
                setEntering.set(false);

                // The dialog itself, not its first tabbable - which is the close button, whose
                // tooltip would then open across the heading the moment the dialog appeared.
                if (panel !== null)
                {
                    const page = document.getElementById('root');
                    if (page !== null && !page.contains(panel))
                    {
                        const inert = page.inert;
                        page.inert = true;
                        releasePage = () => page.inert = inert;
                    }
                    focusQuietly(panel);
                }
            });

            return () =>
            {
                document.removeEventListener('keydown', onKeyDown);
                cancelAnimationFrame(frame);
                releasePage?.();
                if (returnTo !== null && returnTo.isConnected)
                {
                    focusQuietly(returnTo);
                }
            };
        });
        const failure = createMemo(() => wallet.failure());
        const suspension = createMemo(() => wallet.suspension());

        const enter = async (secret: string) =>
        {
            setBusy.set(true);

            try
            {
                const established = await wallet.connectInBrowser(secret);

                if (established !== null)
                {
                    account.adoptWallet(established);
                    props.navigate('/app');
                }
            }
            finally
            {
                setBusy.set(false);
            }
        };

        return Portal({
            children: () => h('div', { class: 'fixed inset-0 z-(--z-overlay) pointer-events-none' },
                h('div',
                    { class: 'absolute inset-0 pointer-events-auto', 'data-kind': 'modal', 'data-wallet-dialog': true },
                    h('div',
                        {
                            class: () => [ OVERLAY_SCRIM, entering() || leaving() ? 'opacity-0' : '' ].filter(Boolean).join(' '),
                            onClick: () => dismiss()
                        }
                    ),
                    h('div',
                        {
                            role: 'dialog',
                            'aria-modal': 'true',
                            tabindex: '-1',
                            ref: (element: HTMLDivElement) => panel = element,
                            'aria-label': () => locale.t('wallet.choose'),
                            class: () => [ OVERLAY_PANEL.modal, 'max-inline-[28rem]', entering() || leaving() ? OVERLAY_HIDDEN.modal : '' ].filter(Boolean).join(' '),
                            onTransitionend: (event: TransitionEvent) =>
                            {
                                if (event.target !== panel || !leaving() || gone)
                                {
                                    return;
                                }
                                gone = true;
                                finish();
                            }
                        },
                        h('header', { class: 'flex items-start justify-between gap-3 border-b border-line p-5' },
                            h('h2', { class: 'title min-w-0 text-ui-xl text-text' }, () => locale.t('wallet.choose')),
                            IconButton({
                                icon: 'close',
                                get label() { return locale.t('wallet.chooseClose'); },
                                onClick: () => dismiss()
                            })
                        ),
                        h('div',
                            {
                                class: 'overflow-y-auto overscroll-contain [touch-action:pan-y] min-block-0 flex flex-col gap-3 p-5'
                            },
                            Show({
                                get when() { return failure() !== null; },
                                children: () => h('div',
                                    {
                                        role: 'alert',
                                        class: 'flex flex-col gap-1 rounded-tile bg-danger/10 px-3 py-2 text-ui-sm text-danger'
                                    },
                                    h('p', {}, () => locale.t(ERRORS[failure()!], { chain: NURA_CHAIN.name })),
                                    Show({
                                        get when() { return suspension(); },
                                        children: (held) => SuspendedNotice({ get held() { return held(); } })
                                    })
                                )
                            }),
                            WalletFileImport({
                                idPrefix: 'chooser-file',
                                replaces: heldBrowserKey() !== null,
                                onOpened: enter
                            })
                        )
                    )
                )
            )
        });
    });
}
