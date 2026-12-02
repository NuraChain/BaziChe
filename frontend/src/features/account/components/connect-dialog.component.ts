import { Portal, createSignal, onMount, createMemo, h, Show, For, componentScope } from 'azerothjs';

import { NURA_CHAIN } from '../../wallet/data/chain.ts';
import '../../../shared/icons/all.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import type { IconName } from '../../../shared/icons/registry.ts';
import { focusQuietly, tabbables } from '../../../shared/lib/focus.ts';
import { qrOf } from '../../../shared/lib/qr.ts';
import {
    announcedWallets,
    discoverWallets,
    NURA_RDNS,
    type AnnouncedWallet,
    type WalletFailure
} from '../../wallet/lib/wallet.ts';
import type { MessageKey } from '../../../locales/en.ts';
import '../../../locales/wallet-catalogue.ts';
import { useAccount } from '../stores/account.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useWallet } from '../../wallet/stores/wallet.store.ts';
import BrowserWalletPanel from '../../wallet/components/browser-wallet-panel.component.ts';
import NuraWalletLinks from '../../wallet/components/nura-wallet-links.component.ts';
import SuspendedNotice from './suspended-notice.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import Spinner from '../../../shared/ui/spinner.component.ts';
import Panel from '../../../shared/ui/panel.component.ts';
import { OVERLAY_HIDDEN, OVERLAY_PANEL, OVERLAY_SCRIM } from '../../../shared/ui/overlay-classes.ts';

interface Choice
{
    /** The EIP-6963 identifier, matched exactly or as the parent of a variant like `.flask`. */
    rdns: string;

    /** A product name, not a translated string: MetaMask is MetaMask in Persian too. */
    name: string;

    glyph: IconName;

    /** Where to get it. Empty for a wallet that cannot be installed into this browser. */
    site: string;
}

/**
 * Nura Wallet has no single install page.
 *
 * It is on several platforms, each with its own store or download, and its phone app injects its
 * provider only into pages loaded inside its OWN in-app browser. A row that called connect and
 * waited would be a button that lies, so it expands into a panel instead: where to get it for each
 * platform (`data/nura-wallet.ts`), and how to open this site from inside it.
 */
const CHOICES: Choice[] = [
    { rdns: NURA_RDNS, name: 'Nura Wallet', glyph: 'games', site: '' },
    { rdns: 'io.metamask', name: 'MetaMask', glyph: 'wallet', site: 'https://metamask.io/download/' },
    { rdns: 'com.trustwallet.app', name: 'Trust Wallet', glyph: 'wallet', site: 'https://trustwallet.com/download' }
];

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

const ROW = 'flex min-h-14 w-full items-center gap-3 rounded-tile border border-line bg-field px-3 py-2.5 text-start';

const LIVE = `${ ROW } cursor-pointer transition-colors duration-150 hover:border-accent/60 hover:bg-raised/60`;

/**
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
        const [present, setPresent] = createSignal<AnnouncedWallet[]>([]);
        const [leaving, setLeaving] = createSignal(false);
        const [entering, setEntering] = createSignal(true);
        const [busy, setBusy] = createSignal('');
        const [showNura, setShowNura] = createSignal(false);
        const [copied, setCopied] = createSignal(false);
        let panel: HTMLElement | null = null;
        let returnTo: HTMLElement | null = null;

        // The closing transition animates transform AND opacity, so transitionend fires twice, and
        // the first one takes this component down - which leaves the second reading `props` off a
        // disposed instance. The callback is captured once, here, and fired at most once.
        const finish = props.close;
        let gone = false;

        const dismiss = () =>
        {
            if (busy() !== '')
            {
                return;
            }
            setLeaving.set(true);
        };
        onMount(() => {
            returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;

            const stopDiscovery = discoverWallets(() => setPresent.set(announcedWallets()));
            setPresent.set(announcedWallets());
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
                stopDiscovery();
                if (returnTo !== null && returnTo.isConnected)
                {
                    focusQuietly(returnTo);
                }
            };
        });
        const here = createMemo(() => typeof window === 'undefined' ? '' : window.location.origin);
        const code = createMemo(() =>
        {
            const hereNow = here();
            return hereNow === '' ? null : qrOf(hereNow);
        });
        const failure = createMemo(() => wallet.failure());
        const suspension = createMemo(() => wallet.suspension());
        const known = (rdns: string) => (choice: Choice) => rdns === choice.rdns || rdns.startsWith(`${ choice.rdns }.`);

        const found = (choice: Choice) => present().find((one) => known(one.rdns)(choice));
        const others = createMemo(() => present().filter((one) => !CHOICES.some(known(one.rdns))));
        const enter = async (choice: Choice, announced: AnnouncedWallet) =>
        {
            if (busy() !== '')
            {
                return;
            }
            setBusy.set(choice.rdns);
            wallet.adopt(announced.provider);

            const established = await wallet.connect();
            setBusy.set('');

            if (established === null)
            {
                return;
            }
            account.adoptWallet(established);
            props.navigate('/app');
        };

        const copyLink = async () =>
        {
            try
            {
                await navigator.clipboard.writeText(here());
                setCopied.set(true);
            }
            catch
            {
                setCopied.set(false);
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
                            h('span', { class: 'flex min-w-0 flex-col gap-1' },
                                h('h2', { class: 'title text-ui-xl text-text' }, () => locale.t('wallet.choose')),
                                h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('wallet.chooseLead'))
                            ),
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
                            h('ul', { class: 'flex flex-col gap-2.5' },
                                For({
                                    get each() { return others(); },
                                    key: (one) => one.rdns,
                                    children: (other) => h('li', {},
                                        h('button',
                                            {
                                                type: 'button',
                                                class: LIVE,
                                                disabled: () => busy() !== '',
                                                'data-wallet': () => other().rdns,
                                                onClick: () =>
                                                {
                                                    const otherNow = other();
                                                    return void enter({ rdns: otherNow.rdns, name: otherNow.name, glyph: 'wallet', site: '' }, otherNow);
                                                }
                                            },
                                            h('span',
                                                {
                                                    class: 'flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-control bg-sunk text-accent'
                                                },
                                                Show({
                                                    get when() { return other().icon !== ''; },
                                                    fallback: () => Icon({ name: 'wallet', get size() { return 18; } }),
                                                    children: () => h('img',
                                                        {
                                                            alt: '',
                                                            class: 'h-9 w-9 object-cover',
                                                            src: () => other().icon
                                                        }
                                                    )
                                                })
                                            ),
                                            h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                                                h('span', { class: 'truncate text-ui-base font-semibold text-text' },
                                                    () => other().name
                                                ),
                                                h('span', { class: 'truncate text-ui-xs text-muted' },
                                                    () => locale.t('wallet.free')
                                                )
                                            ),
                                            Show({
                                                get when() { return busy() === other().rdns; },
                                                fallback: () => Icon({
                                                    name: 'forward',
                                                    get size() { return 16; },
                                                    class: 'icon-flip shrink-0 text-accent'
                                                }),
                                                children: () => Spinner({ get size() { return 16; } })
                                            })
                                        )
                                    )
                                }),
                                For({
                                    get each() { return CHOICES; },
                                    key: (choice) => choice.rdns,
                                    children: (choice) => h('li', {},
                                        Show({
                                            get when() { return found(choice()) !== undefined; },
                                            children: () => h('button',
                                                {
                                                    type: 'button',
                                                    class: LIVE,
                                                    disabled: () => busy() !== '',
                                                    onClick: () =>
                                                    {
                                                        const choiceNow = choice();
                                                        return void enter(choiceNow, found(choiceNow)!);
                                                    }
                                                },
                                                h('span',
                                                    {
                                                        class: 'flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-control bg-sunk text-accent'
                                                    },
                                                    Show({
                                                        get when() { return (found(choice())?.icon ?? '') !== ''; },
                                                        fallback: () => Icon({
                                                            get name() { return choice().glyph; },
                                                            get size() { return 18; }
                                                        }),
                                                        children: () => h('img',
                                                            {
                                                                alt: '',
                                                                class: 'h-9 w-9 object-cover',
                                                                src: () => found(choice())!.icon
                                                            }
                                                        )
                                                    })
                                                ),
                                                h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                                                    h('span',
                                                        { class: 'truncate text-ui-base font-semibold text-text' },
                                                        () => found(choice())!.name
                                                    ),
                                                    h('span', { class: 'truncate text-ui-xs text-muted' },
                                                        () => locale.t('wallet.free')
                                                    )
                                                ),
                                                Show({
                                                    get when() { return busy() === choice().rdns; },
                                                    fallback: () => Icon({
                                                        name: 'forward',
                                                        get size() { return 16; },
                                                        class: 'icon-flip shrink-0 text-accent'
                                                    }),
                                                    children: () => Spinner({ get size() { return 16; } })
                                                })
                                            )
                                        }),
                                        Show({
                                            get when()
                                            {
                                                const choiceNow = choice();
                                                return found(choiceNow) === undefined && choiceNow.rdns === NURA_RDNS;
                                            },
                                            children: () => h('button',
                                                {
                                                    type: 'button',
                                                    class: LIVE,
                                                    'aria-expanded': () => showNura(),
                                                    'aria-label': () => locale.t('wallet.nuraHow'),
                                                    onClick: () => setShowNura.set(!showNura())
                                                },
                                                h('span',
                                                    {
                                                        class: 'flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-sunk text-faint'
                                                    },
                                                    Icon({
                                                        get name() { return choice().glyph; },
                                                        get size() { return 18; }
                                                    })
                                                ),
                                                h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                                                    h('span',
                                                        { class: 'truncate text-ui-base font-semibold text-text' },
                                                        () => choice().name
                                                    ),
                                                    h('span', { class: 'truncate text-ui-xs text-faint' },
                                                        () => locale.t('wallet.missing')
                                                    )
                                                ),
                                                Icon({
                                                    name: 'chevron-down',
                                                    get size() { return 16; },
                                                    get class()
                                                    {
                                                        return [ 'shrink-0 text-accent transition-transform duration-150', showNura() ? 'rotate-180' : '' ].filter(Boolean).join(' ');
                                                    }
                                                })
                                            )
                                        }),
                                        Show({
                                            get when()
                                            {
                                                const choiceNow = choice();
                                                return found(choiceNow) === undefined && choiceNow.rdns !== NURA_RDNS;
                                            },
                                            children: () => h('div', { class: ROW },
                                                h('span',
                                                    {
                                                        class: 'flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-sunk text-faint'
                                                    },
                                                    Icon({
                                                        get name() { return choice().glyph; },
                                                        get size() { return 18; }
                                                    })
                                                ),
                                                h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                                                    h('span',
                                                        { class: 'truncate text-ui-base font-semibold text-text' },
                                                        () => choice().name
                                                    ),
                                                    h('span', { class: 'truncate text-ui-xs text-faint' },
                                                        () => locale.t('wallet.missing')
                                                    )
                                                ),
                                                h('a',
                                                    {
                                                        target: '_blank',
                                                        rel: 'noreferrer noopener',
                                                        class: 'flex min-h-11 shrink-0 items-center rounded-control px-2 text-ui-sm font-semibold text-accent',
                                                        href: () => choice().site
                                                    },
                                                    () => locale.t('wallet.getIt')
                                                )
                                            )
                                        })
                                    )
                                })
                            ),
                            Show({
                                get when() { return showNura(); },
                                children: () => Panel({
                                    tone: 'sunk',
                                    stack: 'md',
                                    children: () => [
                                        NuraWalletLinks(),
                                        Show({
                                            get when() { return code() !== null; },
                                            children: () => h('div',
                                                {
                                                    class: 'flex flex-col items-center gap-2 border-t border-line pt-4 text-center'
                                                },
                                                h('p', { class: 'max-w-[38ch] text-ui-sm text-muted' },
                                                    () => locale.t('wallet.nuraOnly')
                                                ),
                                                h('svg',
                                                    {
                                                        class: 'h-40 w-40 rounded-control bg-white p-1',
                                                        role: 'img',
                                                        viewBox: () =>
                                                        {
                                                            const codeNow = code();
                                                            return `-2 -2 ${ codeNow!.size + 4 } ${ codeNow!.size + 4 }`;
                                                        },
                                                        'aria-label': () => locale.t('wallet.qrOf', { url: here() })
                                                    },
                                                    h('path', { fill: '#000000', d: () => code()!.path })
                                                ),
                                                h('p', { class: 'w-full truncate text-ui-xs text-faint', dir: 'ltr' },
                                                    () => here()
                                                ),
                                                Button({
                                                    variant: 'outline',
                                                    size: 'sm',
                                                    leading: 'copy',
                                                    onClick: () => void copyLink(),
                                                    children: () => locale.t(
                                                        copied() ? 'wallet.linkCopied' : 'wallet.copyLink'
                                                    )
                                                })
                                            )
                                        })
                                    ]
                                })
                            }),
                            h('p',
                                {
                                    class: 'text-center text-ui-xs font-semibold uppercase tracking-wide text-faint',
                                    'aria-hidden': 'true'
                                },
                                () => locale.t('browserWallet.or')
                            ),
                            BrowserWalletPanel({
                                idPrefix: 'chooser-browser',
                                onConnected: (established) =>
                                {
                                    account.adoptWallet(established);
                                    props.navigate('/app');
                                }
                            })
                        )
                    )
                )
            )
        });
    });
}
