import { createMemo, h, Show, componentScope } from 'azerothjs';

import { may } from '../../../../../backend/src/contract.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import type { IconName } from '../../../shared/icons/registry.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useSession } from '../../account/stores/session.store.ts';

export type Feature = 'shop' | 'paid' | 'donations' | 'markets';

const ICONS: Record<Feature, IconName> = { shop: 'bag', paid: 'coins', donations: 'gift', markets: 'trophy' };

/** The names in the server's `.env` that turn each feature on, all of them together. */
export const SWITCHED_BY: Record<Feature, readonly string[]> = {
    shop: ['NURA_SHOP_ADDRESS', 'NURA_REFEREE_KEY', 'NURA_RPC_URL', 'NURA_CHAIN_ID'],
    paid: ['NURA_VAULT_ADDRESS', 'NURA_REFEREE_KEY', 'NURA_RPC_URL', 'NURA_CHAIN_ID'],
    donations: ['NURA_TIPS_ADDRESS', 'NURA_RPC_URL', 'NURA_CHAIN_ID'],
    markets: ['NURA_MARKETS_ADDRESS', 'NURA_REFEREE_KEY', 'NURA_RPC_URL', 'NURA_CHAIN_ID']
};

/**
 * Where a feature this server does not run would be: it is turned off right now, said beside what it would
 * be, and whoever runs the money is told which settings turn it on.
 */
export default function FeatureOff(props: { feature: Feature; brief?: boolean; class?: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const session = useSession();
        const operator = createMemo(() => may(session.account()?.staff ?? null, 'money'));
        const told = createMemo(() => props.brief !== true);
        const title = createMemo(() => locale.t(`off.${ props.feature }`));
        const lead = createMemo(() => locale.t(`off.${ props.feature }.lead`));
        const how = createMemo(() => locale.t('off.how', { names: locale.list([...SWITCHED_BY[props.feature]]) }));

        return h('div',
            {
                role: 'note',
                'data-off': () => props.feature,
                class: () => `flex items-start gap-3 rounded-panel border border-gold/40 bg-gold/10 p-3 ${ props.class ?? '' }`
            },
            h('span',
                {
                    class: 'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold/20 text-gold',
                    'aria-hidden': 'true'
                },
                Icon({ get name() { return ICONS[props.feature]; }, get size() { return 18; } })
            ),
            // self-center: a one-line notice sits level with its icon; a longer one is taller, so it starts at the top.
            h('span', { class: 'flex min-w-0 flex-col gap-0.5 self-center' },
                h('span', { class: 'text-ui-sm font-semibold text-text' }, () => title()),
                Show({
                    get when() { return told(); },
                    children: () => h('span', { class: 'text-ui-sm text-muted' }, () => lead())
                }),
                Show({
                    get when() { return operator(); },
                    children: () => h('span', { class: 'text-ui-xs text-faint [overflow-wrap:anywhere]', 'data-off-how': true },
                        () => how()
                    )
                })
            )
        );
    });
}
