import { createMemo, Switch, Match, h, componentScope } from 'azerothjs';

import { NURA_CHAIN } from '../../wallet/data/chain.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { explorerTx } from '../../wallet/lib/nura.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

/**
 * That a look or a legendary achievement is held on NuraChain as a soulbound token: "On NuraChain",
 * linking to the transaction that minted it, or "Minting" while it is on its way. Nothing for a
 * thing that is not a token, so it can be put beside anything a person owns.
 */
export default function NftMark(props: { mark?: { state: 'minting' | 'minted'; hash?: string }; class?: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const link = createMemo(() => props.mark?.state === 'minted' && props.mark.hash !== undefined ? explorerTx(Number(NURA_CHAIN.chainId), props.mark.hash) : null);
        const shell = createMemo(() => [ 'inline-flex items-center gap-1 text-ui-2xs font-semibold', props.class ?? '' ].join(' '));

        return Switch({
            children: () => [
                Match({
                    get when() { return link() !== null; },
                    children: () => h('a',
                        {
                            target: '_blank',
                            rel: 'noopener noreferrer',
                            'data-nft': 'minted',
                            href: () => link() ?? undefined,
                            class: () => `${ shell() } text-accent hover:underline`
                        },
                        Icon({ name: 'verified', get size() { return 12; } }),
                        h('span', {}, () => locale.t('nft.onChain'))
                    )
                }),
                Match({
                    get when() { return props.mark?.state === 'minted'; },
                    children: () => h('span', { 'data-nft': 'minted', class: () => `${ shell() } text-accent` },
                        Icon({ name: 'verified', get size() { return 12; } }),
                        h('span', {}, () => locale.t('nft.onChain'))
                    )
                }),
                Match({
                    get when() { return props.mark?.state === 'minting'; },
                    children: () => h('span', { 'data-nft': 'minting', class: () => `${ shell() } text-faint` },
                        h('span', {}, () => locale.t('nft.minting'))
                    )
                })
            ]
        });
    });
}
