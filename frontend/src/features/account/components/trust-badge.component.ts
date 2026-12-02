import { h, componentScope } from 'azerothjs';

import type { Attestation } from '../../../shared/api/api.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import Tooltip from '../../../shared/ui/tooltip.component.ts';
import type { IconName } from '../../../shared/icons/registry.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

const ICON: Record<Attestation, IconName> = {
    wallet: 'verified',
    contract: 'shield'
};

const SAYS: Record<Attestation, MessageKey> = {
    wallet: 'devices.attested.wallet',
    contract: 'devices.attested.contract'
};

const HINT: Record<Attestation, MessageKey> = {
    wallet: 'devices.attested.walletHint',
    contract: 'devices.attested.contractHint'
};

const TONE: Record<Attestation, string> = {
    wallet: 'text-live',
    contract: 'text-accent'
};

/**
 * Who vouched for a device.
 *
 * `attested` is REQUIRED and there is no default. That is the whole design: a device that was not
 * proven by the account's own wallet must not be able to render as wallet-verified because
 * somebody forgot to pass the prop, and the way to guarantee that is to make forgetting it fail to
 * compile rather than fail quietly on a screen.
 *
 * **The hint is the product's own `Tooltip`, not `title`.** It was the browser's for a while, which
 * on this badge is the worst place for it: the difference between a wallet-attested device and a
 * contract-attested one is the whole of the peer story, and a native `title` cannot be styled,
 * cannot be reached by a finger at all, waits about a second, and renders in the OS's font at the
 * OS's size - which on a Persian page is a Latin font drawing Persian text.
 */
export default function TrustBadge(props: { attested: Attestation; class?: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();

        return Tooltip({
            get label() { return locale.t(HINT[props.attested]); },
            children: () => h('span',
                {
                    class: () => [
                        'inline-flex items-center gap-1 text-ui-xs font-semibold',
                        TONE[props.attested],
                        props.class ?? ''
                    ].join(' ')
                },
                Icon({ get name() { return ICON[props.attested]; }, get size() { return 14; } }),
                () => locale.t(SAYS[props.attested])
            )
        });
    });
}
