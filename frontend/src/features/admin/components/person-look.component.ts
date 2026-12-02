import { createMemo, h, Show, componentScope } from 'azerothjs';

import type { AdminPerson } from '../../../../../backend/src/contract.ts';
import { itemName } from '../../shop/lib/shop.ts';
import { handleParts } from '../lib/staff-words.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import Said from './said.component.ts';
import When from '../../../shared/ui/when.component.ts';

export type AdminLook = AdminPerson['looks'][number];

const CAME = {
    purchase: 'admin.person.look.bought',
    grant: 'admin.person.look.grant',
    reward: 'admin.person.look.reward'
} as const;

export default function PersonLook(props: { look: AdminLook; mayTake: boolean; onTake: () => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const name = createMemo(() => itemName(props.look.item, locale));
        const how = createMemo(() => props.look.via === 'gift'
            ? handleParts(locale.t('admin.person.look.gift', { from: '{from}' }), { from: props.look.from ?? '' })
            : [{ at: 0, text: locale.t(CAME[props.look.via]), handle: false }]);
        const worn = createMemo(() => props.look.worn);
        const takeable = createMemo(() => props.mayTake && props.look.via === 'grant');
        const takeLabel = createMemo(() => locale.t('admin.person.look.takeLabel', { look: name() }));

        return h('div',
            {
                class: 'flex items-center gap-3 py-2',
                'data-look': () => props.look.item,
                'data-via': () => props.look.via
            },
            h('img',
                {
                    alt: '',
                    width: '48',
                    height: '36',
                    loading: 'lazy',
                    decoding: 'async',
                    class: 'h-9 w-12 shrink-0 rounded-tile border border-line bg-sunk object-cover',
                    src: () => `/looks/${ props.look.item }.svg`
                }
            ),
            h('div', { class: 'flex min-w-0 flex-1 flex-col gap-0.5' },
                h('p', { class: 'flex flex-wrap items-center gap-x-2 gap-y-1 text-ui-sm font-semibold text-text' },
                    h('span', { class: 'min-w-0', 'data-name': true }, () => name()),
                    Show({
                        get when() { return worn(); },
                        children: () => Badge({ get text() { return locale.t('shop.inUse'); }, tone: 'accent' })
                    })
                ),
                h('p', { class: 'facts text-ui-xs text-faint' },
                    h('span', { 'data-how': true }, Said({ get parts() { return how(); } })),
                    When({ get at() { return props.look.at; } })
                )
            ),
            Show({
                get when() { return takeable(); },
                children: () => Button({
                    variant: 'destructive-ghost',
                    size: 'sm',
                    class: 'shrink-0',
                    get label() { return takeLabel(); },
                    get onClick() { return props.onTake; },
                    children: () => locale.t('admin.person.look.take')
                })
            })
        );
    });
}
