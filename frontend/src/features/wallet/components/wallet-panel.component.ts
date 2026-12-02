import { createMemo, h, Show, For, componentScope } from 'azerothjs';

import type { Account } from '../../../shared/api/api.ts';
import { NURA_CHAIN, chainIsConfigured } from '../data/chain.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useWallet } from '../stores/wallet.store.ts';
import NuraWalletLinks from './nura-wallet-links.component.ts';
import SuspendedNotice from '../../account/components/suspended-notice.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import Spinner from '../../../shared/ui/spinner.component.ts';
import Tooltip from '../../../shared/ui/tooltip.component.ts';
import { PANEL_TONE } from '../../../shared/ui/variants.ts';

export default function WalletPanel(props: { onConnected: (account: Account) => void; onChoose: () => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const wallet = useWallet();
        const status = createMemo(() => wallet.status());
        const name = createMemo(() => wallet.name() ?? locale.t('wallet.unnamed'));
        const busy = createMemo(() =>
        {
            const statusNow = status();
            return statusNow === 'connecting' || statusNow === 'signing';
        });
        const failure = createMemo(() => wallet.failure());
        const suspension = createMemo(() => wallet.suspension());
        const errorKey = createMemo(() => ((): MessageKey | null =>
        {
            if (failure() === null)
            {
                return null;
            }
            if (failure() === 'rejected')
            {
                return 'wallet.error.rejected';
            }
            if (failure() === 'pending')
            {
                return 'wallet.error.pending';
            }
            if (failure() === 'chain')
            {
                return 'wallet.error.chain';
            }
            if (failure() === 'unauthorized')
            {
                return 'wallet.error.unauthorized';
            }
            if (failure() === 'unavailable')
            {
                return 'wallet.error.unavailable';
            }
            if (failure() === 'busy')
            {
                return 'wallet.error.busy';
            }
            if (failure() === 'suspended')
            {
                return 'wallet.error.suspended';
            }
            return failure() === 'no-wallet' ? 'wallet.error.noWallet' : 'wallet.error.unknown';
        })());
        const assurances = createMemo(() => [
            { id: 'free', icon: 'key' as const, label: locale.t('wallet.free') },
            { id: 'gas', icon: 'coins' as const, label: locale.t('wallet.noGas') },
            { id: 'keys', icon: 'shield' as const, label: locale.t('wallet.selfCustody') }
        ]);
        const connect = async () =>
        {
            const account = await wallet.connect();
            if (account !== null)
            {
                props.onConnected(account);
            }
        };

        return h('section',
            {
                'aria-labelledby': 'wallet-heading',
                class: () => `relative overflow-hidden rounded-panel p-5 sm:p-6 ${ PANEL_TONE.field } border-accent/30`
            },
            h('span',
                {
                    class: 'pointer-events-none absolute -end-16 -top-20 h-48 w-48 rounded-full bg-accent/15 blur-3xl',
                    'aria-hidden': 'true'
                }
            ),
            h('div', { class: 'relative flex flex-wrap items-center gap-2' },
                Tooltip({
                    get label()
                    {
                        return locale.t(
                            'wallet.chainExplainer',
                            { chain: NURA_CHAIN.name, token: NURA_CHAIN.currency.symbol }
                        );
                    },
                    side: 'bottom',
                    children: () => h('span',
                        {
                            class: 'flex items-center gap-1.5 rounded-full bg-live/15 px-2.5 py-1 text-ui-xs font-semibold text-live'
                        },
                        h('span', { class: 'live-dot h-1.5 w-1.5 rounded-full', 'aria-hidden': 'true' }),
                        NURA_CHAIN.name
                    )
                }),
                h('a',
                    {
                        target: '_blank',
                        rel: 'noreferrer noopener',
                        class: 'relative flex items-center gap-1 rounded-full px-2 py-1 text-ui-xs font-semibold text-muted hover:text-accent coarse:before:absolute coarse:before:-inset-y-2.5 coarse:before:inset-x-0',
                        href: NURA_CHAIN.site
                    },
                    () => locale.t('wallet.learn', { chain: NURA_CHAIN.name }),
                    Icon({ name: 'forward', get size() { return 12; }, class: 'icon-flip' })
                )
            ),
            h('h2', { id: 'wallet-heading', class: 'relative mt-3 text-display-md leading-tight' },
                () => locale.t('wallet.title')
            ),
            h('p', { class: 'relative mt-2 max-w-[48ch] text-ui-md text-muted' },
                () => locale.t('wallet.lead', { chain: NURA_CHAIN.name })
            ),
            Show({
                get when() { return status() === 'signing'; },
                children: () => h('p',
                    { class: 'relative mt-4 flex items-start gap-2 rounded-tile bg-accent/10 p-3 text-ui-sm text-text' },
                    Icon({ name: 'edit', get size() { return 16; }, class: 'mt-0.5 shrink-0 text-accent' }),
                    h('span', {},
                        h('span', { class: 'block font-semibold' },
                            () => locale.t('wallet.signing', { wallet: name() })
                        ),
                        () => locale.t('wallet.signingLead')
                    )
                )
            }),
            Show({
                get when() { return errorKey() !== null; },
                children: () => h('div',
                    {
                        class: 'relative mt-4 flex items-start gap-2 rounded-tile bg-danger/10 p-3 text-ui-sm text-danger',
                        role: 'alert'
                    },
                    Icon({ name: 'alert', get size() { return 16; }, class: 'mt-0.5 shrink-0' }),
                    h('div', { class: 'flex min-w-0 flex-col gap-1' },
                        h('p', {}, () => locale.t(errorKey()!, { chain: NURA_CHAIN.name })),
                        Show({
                            get when() { return suspension(); },
                            children: (held) => SuspendedNotice({ get held() { return held(); } })
                        })
                    )
                )
            }),
            h('div', { class: 'relative mt-5 flex flex-col gap-3' },
                Show({
                    get when() { return wallet.available(); },
                    fallback: () => Button({
                        variant: 'primary',
                        size: 'lg',
                        block: true,
                        leading: 'wallet',
                        get onClick() { return props.onChoose; },
                        children: () => locale.t('wallet.connect')
                    }),
                    children: () => Button({
                        variant: 'primary',
                        size: 'lg',
                        block: true,
                        get loading() { return busy(); },
                        leading: 'key',
                        onClick: () => void connect(),
                        children: () =>
                        {
                            const nameNow = name();
                            return busy()
                                ? locale.t('wallet.connecting', { wallet: nameNow })
                                : locale.t(failure() === null ? 'wallet.connect' : 'wallet.retry', { wallet: nameNow });
                        }
                    })
                }),
                h('p', { class: 'flex items-center gap-1.5 text-ui-xs text-faint' },
                    Icon({ name: 'info', get size() { return 13; } }),
                    () => chainIsConfigured()
                        ? locale.t('wallet.chainSwitch', { chain: NURA_CHAIN.name })
                        : locale.t('wallet.chainUnset')
                ),
                h('ul', { class: 'flex flex-wrap gap-x-4 gap-y-1.5', 'aria-label': () => locale.t('wallet.title') },
                    For({
                        get each() { return assurances(); },
                        key: (item) => item.id,
                        children: (item) => h('li', { class: 'flex items-center gap-1.5 text-ui-xs font-semibold text-muted' },
                            Icon({ get name() { return item().icon; }, get size() { return 13; }, class: 'text-live' }),
                            () => item().label
                        )
                    })
                ),
                NuraWalletLinks({ class: 'mt-2 border-t border-line pt-4' })
            ),
            Show({
                get when() { return busy(); },
                children: () => h('span', { class: 'absolute end-5 top-5', 'aria-hidden': 'true' },
                    Spinner({ get size() { return 20; }, class: 'text-accent' })
                )
            })
        );
    });
}
