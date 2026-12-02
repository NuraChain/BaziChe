import { createMemo, h, For, componentScope } from 'azerothjs';

import { NURA_WALLET_LINKS, NURA_WALLET_RELEASES, NURA_WALLET_SOON } from '../data/nura-wallet.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

const LINK = 'flex min-h-11 items-center gap-2 rounded-control border border-line bg-field px-3 py-2 text-ui-sm font-semibold text-text transition-colors duration-150 hover:border-accent/60 hover:text-accent';

/**
 * Nura Wallet for every platform it is on, each a link that leaves for the store or the download.
 *
 * Shown where somebody is choosing a wallet, because "not in this browser" with nowhere to go is a
 * dead end. Product and platform names are not translated - Windows is Windows in Persian too.
 */
export default function NuraWalletLinks(props: { class?: string } = {})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const soon = createMemo(() => NURA_WALLET_SOON.join(' · '));

        return h('section',
            {
                'data-nura-links': true,
                class: () => [ 'flex flex-col gap-2.5', props.class ?? '' ].filter(Boolean).join(' '),
                'aria-label': () => locale.t('wallet.nuraGet')
            },
            h('h3', { class: 'text-ui-sm font-semibold text-text' }, () => locale.t('wallet.nuraGet')),
            h('ul', { class: 'grid grid-cols-2 gap-2' },
                For({
                    get each() { return [...NURA_WALLET_LINKS]; },
                    key: (link) => link.id,
                    children: (link) => h('li', {},
                        h('a',
                            {
                                target: '_blank',
                                rel: 'noreferrer noopener',
                                href: () => link().url,
                                class: LINK,
                                'data-platform': () => link().id
                            },
                            Icon({ name: 'download', get size() { return 15; }, class: 'shrink-0 text-accent' }),
                            h('span', { class: 'min-w-0 truncate', dir: 'ltr' },
                                () =>
                                {
                                    const linkNow = link();
                                    return linkNow.kind === 'apk'
                                        ? locale.t('wallet.nuraApk', { platform: linkNow.platform })
                                        : linkNow.platform;
                                }
                            )
                        )
                    )
                })
            ),
            h('div', { class: 'flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-ui-xs' },
                h('a',
                    {
                        target: '_blank',
                        rel: 'noreferrer noopener',
                        class: 'font-semibold text-accent hover:underline',
                        'data-releases': true,
                        href: NURA_WALLET_RELEASES
                    },
                    () => locale.t('wallet.nuraAll')
                ),
                h('span', { class: 'text-faint', 'data-soon': true },
                    () => locale.t('wallet.nuraSoon', { platforms: soon() })
                )
            )
        );
    });
}
