import { createMemo, h, componentScope } from 'azerothjs';

import { NURA_CHAIN } from '../../wallet/data/chain.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { Suspended } from '../../wallet/stores/wallet.store.ts';

const WHY: Readonly<Record<string, MessageKey>> = {
    harassment: 'wallet.suspended.harassment',
    spam: 'wallet.suspended.spam',
    cheating: 'wallet.suspended.cheating',
    inappropriate: 'wallet.suspended.inappropriate',
    other: 'wallet.suspended.other'
};

export default function SuspendedNotice(props: { held: Suspended })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const term = createMemo(() => props.held.until === undefined
            ? locale.t('wallet.suspended.forGood')
            : locale.t('wallet.suspended.until', { when: locale.date(Date.parse(props.held.until), { dateStyle: 'long', timeStyle: 'short' }) }));
        const why = createMemo(() => locale.t('wallet.suspended.why', { category: locale.t(WHY[props.held.category] ?? 'wallet.suspended.other') }));
        const banked = createMemo(() => props.held.vault !== undefined && NURA_CHAIN.explorerUrls.length > 0);
        const explorer = createMemo(() => `${ NURA_CHAIN.explorerUrls[0] ?? '' }/address/${ props.held.vault ?? '' }`);

        return h('div', { class: 'flex flex-col gap-1', 'data-suspended': true },
            h('p', { 'data-term': true }, () => term()),
            h('p', { 'data-why': true }, () => why()),
            h('p', { 'data-nura': true, hidden: () => !banked() },
                h('span', {}, () => locale.t('wallet.suspended.nura')),
                ' ',
                h('a',
                    {
                        target: '_blank',
                        rel: 'noopener noreferrer',
                        class: 'font-semibold underline',
                        href: () => explorer()
                    },
                    () => locale.t('wallet.suspended.vault')
                )
            )
        );
    });
}
