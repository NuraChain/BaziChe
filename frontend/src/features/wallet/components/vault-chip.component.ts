import { createMemo, Show, h, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import { nuraOf } from '../lib/nura.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useVault } from '../stores/vault.store.ts';
import Panel from '../../../shared/ui/panel.component.ts';

export default function VaultChip(props: { class?: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const vaults = useVault();
        const held = createMemo(() => vaults.state());
        const free = createMemo(() =>
        {
            const heldNow = held();
            return heldNow !== null && heldNow.configured ? heldNow.balances?.free ?? null : null;
        });
        const off = createMemo(() =>
        {
            const heldNow = held();
            return heldNow !== null && !heldNow.configured;
        });
        const counted = createMemo(() => free() !== null);
        const shown = createMemo(() => counted() || off());
        const figure = createMemo(() => locale.n(nuraOf(free() ?? '0'), { maximumFractionDigits: 4 }));

        return Show({
            get when() { return shown(); },
            children: () => Panel({
                to: '/app/me/wallet',
                pad: 'sm',
                get class() { return `flex items-center gap-3 ${ props.class ?? '' }`; },
                children: () => [
                    h('span',
                        {
                            class: 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent',
                            'aria-hidden': 'true'
                        },
                        Icon({ name: 'coins', get size() { return 18; } })
                    ),
                    h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                        h('span', { class: 'text-ui-md font-semibold text-text' }, () => locale.t('vault.title')),
                        Show({
                            get when() { return counted(); },
                            children: () => h('span',
                                { class: 'flex min-w-0 flex-wrap items-baseline gap-x-1.5 text-ui-sm text-muted' },
                                h('span', {}, () => locale.t('vault.free')),
                                h('span', { class: 'font-semibold text-text' },
                                    h('span', { class: 'tally' }, () => figure()),
                                    ' NURA'
                                )
                            )
                        }),
                        Show({
                            get when() { return off(); },
                            children: () => h('span', { class: 'text-ui-sm text-gold', 'data-off': 'paid' },
                                () => locale.t('off.paid')
                            )
                        })
                    ),
                    Icon({ name: 'chevron-right', get size() { return 18; }, class: 'icon-flip shrink-0 text-faint' })
                ]
            })
        });
    });
}
