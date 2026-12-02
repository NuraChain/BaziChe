import { createMemo, h, Show, For, componentScope } from 'azerothjs';

import type { ShopCollection } from '../../../../../backend/src/contract.ts';
import { collectionName } from '../../shop/lib/shop.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import ShopItemRow, { ITEM_COLUMNS, type AdminShopItem } from './shop-item-row.component.ts';

export default function ShopGroup(props: {
    collection: ShopCollection;
    items: AdminShopItem[];
    featured: boolean;
    onChange: (item: AdminShopItem) => void;
    onOrders: (item: AdminShopItem) => void;
    onFeature: () => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const name = createMemo(() => collectionName(props.collection, locale));
        const onTop = createMemo(() => props.featured);
        const putLabel = createMemo(() => locale.t('admin.shop.putOnTopLabel', { collection: name() }));
        const heading = createMemo(() => `admin-shop-${ props.collection }`);

        return h('section',
            {
                class: 'flex flex-col gap-3',
                'aria-labelledby': () => heading(),
                'data-collection': () => props.collection
            },
            h('div', { class: 'flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2' },
                h('img',
                    {
                        alt: '',
                        width: '28',
                        height: '28',
                        class: 'h-7 w-7 shrink-0',
                        src: () => `/sigils/${ props.collection }.svg`
                    }
                ),
                h('h2', { class: 'text-ui-lg font-semibold text-text', id: () => heading() }, () => name()),
                h('div', { class: 'ms-auto flex items-center', 'data-top': true },
                    Show({
                        get when() { return onTop(); },
                        fallback: () => Button({
                            variant: 'ghost',
                            size: 'sm',
                            leading: 'star',
                            get label() { return putLabel(); },
                            get onClick() { return props.onFeature; },
                            children: () => locale.t('admin.shop.putOnTop')
                        }),
                        children: () => Badge({ dot: true, get text() { return locale.t('admin.shop.onTop'); }, tone: 'gold' })
                    })
                )
            ),
            h('div', { class: 'overflow-hidden rounded-panel border border-line bg-field' },
                h('div',
                    {
                        'aria-hidden': 'true',
                        'data-columns': true,
                        class: () => `hidden gap-4 border-b border-line px-4 py-2.5 text-ui-xs font-semibold text-faint @2xl:grid ${ ITEM_COLUMNS }`
                    },
                    h('span', { class: 'col-start-2' }, () => locale.t('admin.shop.column.look')),
                    h('span', {}, () => locale.t('admin.shop.column.price')),
                    h('span', {}, () => locale.t('admin.shop.column.sale')),
                    h('span', {}, () => locale.t('admin.shop.column.sold'))
                ),
                h('ul', { class: 'divide-y divide-line' },
                    For({
                        get each() { return props.items; },
                        key: (one) => one.id,
                        children: (row) => h('li', {},
                            ShopItemRow({
                                get item() { return row(); },
                                onChange: () => props.onChange(row()),
                                onOrders: () => props.onOrders(row())
                            })
                        )
                    })
                )
            )
        );
    });
}
