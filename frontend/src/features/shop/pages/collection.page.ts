import { untrack, useHead, createMemo, onMount, createEffect, Show, h, For, componentScope } from 'azerothjs';

import { CELEBRATION_SLOT, GAME_SLOTS, PROFILE_SLOTS, SHOP_SLOTS, type ShopSlot } from '../../../../../backend/src/contract.ts';
import Page from '../../../shared/ui/page.component.ts';
import PageHeader from '../../../shared/ui/page-header.component.ts';
import NftMark from '../components/nft-mark.component.ts';
import OrderRow from '../components/order-row.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import LoadMore from '../../../shared/ui/load-more.component.ts';
import Panel from '../../../shared/ui/panel.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import { GAMES } from '../../../shared/data/games.ts';
import { burstOver } from '../../../engine/looks/equip.ts';
import { createVoices, type SoundHandle } from '../../../engine/core/sound.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { itemName } from '../lib/shop.ts';
import '../../../locales/shop-catalogue.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useSettings } from '../../account/stores/settings.store.ts';
import { useShop } from '../stores/shop.store.ts';

interface Area
{
    id: string;
    name: MessageKey;
    slots: readonly ShopSlot[];
    table: boolean;
}

export default function CollectionPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const shop = useShop();
        const people = usePeople();
        const settings = useSettings();

        let voices: SoundHandle | null = null;

        useHead({ title: () => locale.t('shop.collection.title') });

        const areas: Area[] = [
            { id: 'profile', name: 'shop.collection.profile', slots: PROFILE_SLOTS, table: false },
            ...GAMES.filter((game) => Object.hasOwn(GAME_SLOTS, game.id)).map((game) => ({
                id: game.id,
                name: game.nameKey,
                slots: GAME_SLOTS[game.id as keyof typeof GAME_SLOTS],
                table: true
            })),
            { id: 'table', name: 'shop.collection.everyTable', slots: [CELEBRATION_SLOT], table: true }
        ];
        const held = createMemo(() => shop.collection());
        const awaited = createMemo(() => held() === null && shop.collectionLoading());
        const refused = createMemo(() => held() === null && !shop.collectionLoading() && shop.collectionFailed());
        const shown = createMemo(() => held() !== null);
        const gifts = createMemo(() => held()?.owned.filter((one) => one.via === 'gift') ?? []);
        const given = createMemo(() => gifts().length > 0);
        /** The looks minted, or being minted, into the reader's wallet: nothing until the minter runs. */
        const chained = createMemo(() => held()?.owned.filter((one) => one.nft !== undefined) ?? []);
        const orders = createMemo(() => [...shop.orders()]);
        const ordered = createMemo(() => orders().length > 0);
        const quiet = createMemo(() => !ordered() && !shop.ordersLoading());
        const older = createMemo(() => shop.hasOlder());
        const choices = (slot: ShopSlot) => (held()?.owned ?? []).filter((one) => !one.item.startsWith('bundle.') && SHOP_SLOTS[slot] === one.item.split('.')[0]).map((one) => one.item);

        const choose = (slot: ShopSlot, item: string | null, pressed?: HTMLElement) =>
        {
            const drawing = pressed?.querySelector('img') ?? null;

            if (item !== null && drawing !== null && shop.chosen(slot) !== item)
            {
                burstOver(drawing, item, voices);
            }
            void shop.choose(slot, item);
        };

        const when = (at: string) => locale.date(Date.parse(at), { dateStyle: 'medium' });
        onMount(() => {
            shop.want('orders');
            voices = createVoices(untrack(() => settings.settings().sound));

            const unlisten = shop.listen();

            return () =>
            {
                unlisten();
                voices?.dispose();
                voices = null;
            };
        });
        createEffect(() => {
            const on = settings.settings().sound;

            untrack(() => voices?.setEnabled(on));
        });

        return Page({
            width: 'narrow',
            get label() { return locale.t('shop.collection.title'); },
            onRefresh: () => void shop.refresh(),
            children: () => [
                PageHeader({
                    get title() { return locale.t('shop.collection.title'); },
                    get lead() { return locale.t('shop.collection.lead'); }
                }),
                Show({
                    get when() { return awaited(); },
                    children: () => h('div', { class: 'flex flex-col gap-4', 'data-reading': true },
                        h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                        Skeleton({ get lines() { return 3; }, class: 'rounded-panel border border-line bg-field p-4' }),
                        Skeleton({ get lines() { return 3; }, class: 'rounded-panel border border-line bg-field p-4' })
                    )
                }),
                Show({
                    get when() { return refused(); },
                    children: () => ErrorState({
                        get error() { return shop.collectionError(); },
                        get title() { return locale.t('shop.failed'); },
                        onRetry: () => void shop.refresh()
                    })
                }),
                Show({
                    get when() { return shown(); },
                    children: () => h('div', { class: 'flex flex-col gap-6' },
                        For({
                            get each() { return areas; },
                            key: (area) => area.id,
                            children: (area) => h('div', {},
                                Panel({
                                    section: true,
                                    stack: 'md',
                                    get labelledBy() { return `area-${ area().id }`; },
                                    children: () => [
                                        h('div', { class: 'flex flex-wrap items-baseline justify-between gap-2' },
                                            h('h2',
                                                {
                                                    class: 'text-ui-lg font-semibold text-text',
                                                    id: () => `area-${ area().id }`
                                                },
                                                () => locale.t(area().name)
                                            ),
                                            Show({
                                                get when() { return area().table; },
                                                children: () => h('span', { class: 'text-ui-xs text-muted' },
                                                    () => locale.t('shop.nextGame')
                                                )
                                            })
                                        ),
                                        For({
                                            get each() { return [...area().slots]; },
                                            key: (slot) => slot,
                                            children: (slot) => h('div',
                                                {
                                                    class: 'flex flex-col gap-2 @xl:flex-row @xl:items-center @xl:gap-4',
                                                    'data-slot': () => slot()
                                                },
                                                h('h3',
                                                    {
                                                        class: 'text-ui-sm font-semibold text-muted @xl:w-40 @xl:shrink-0'
                                                    },
                                                    () => locale.t(`shop.kinds.${ SHOP_SLOTS[slot()] }`)
                                                ),
                                                h('ul',
                                                    {
                                                        class: 'flex min-w-0 gap-2 overflow-x-auto pb-1 [scrollbar-width:none]',
                                                        'aria-label': () => locale.t(
                                                            `shop.kinds.${ SHOP_SLOTS[slot()] }`
                                                        )
                                                    },
                                                    h('li', { class: 'shrink-0' },
                                                        h('button',
                                                            {
                                                                type: 'button',
                                                                class: 'look-choice flex w-24 flex-col items-center gap-1.5 rounded-tile border border-line bg-sunk p-2 text-center',
                                                                'aria-pressed': () => shop.chosen(slot()) === null,
                                                                onClick: () => choose(slot(), null)
                                                            },
                                                            h('span',
                                                                {
                                                                    class: 'flex aspect-[4/3] w-full items-center justify-center rounded-control bg-raised text-muted',
                                                                    'aria-hidden': 'true'
                                                                },
                                                                Icon({ name: 'selected', get size() { return 18; } })
                                                            ),
                                                            h('span',
                                                                {
                                                                    class: 'w-full truncate text-ui-xs font-semibold text-text'
                                                                },
                                                                () => locale.t('shop.classic')
                                                            )
                                                        )
                                                    ),
                                                    For({
                                                        get each() { return choices(slot()); },
                                                        key: (item) => item,
                                                        children: (item) => h('li', { class: 'shrink-0' },
                                                            h('button',
                                                                {
                                                                    type: 'button',
                                                                    class: 'look-choice flex w-24 flex-col items-center gap-1.5 rounded-tile border border-line bg-sunk p-2 text-center',
                                                                    'aria-pressed': () => shop.chosen(slot()) === item(),
                                                                    onClick: (event: PointerEvent) => choose(
                                                                        slot(),
                                                                        item(),
                                                                        event.currentTarget as HTMLElement
                                                                    )
                                                                },
                                                                h('img',
                                                                    {
                                                                        alt: '',
                                                                        width: '80',
                                                                        height: '60',
                                                                        loading: 'lazy',
                                                                        decoding: 'async',
                                                                        class: 'block aspect-[4/3] w-full rounded-control',
                                                                        src: () => `/looks/${ item() }.svg`
                                                                    }
                                                                ),
                                                                h('span',
                                                                    {
                                                                        class: 'line-clamp-2 w-full text-ui-xs font-semibold leading-tight text-text [overflow-wrap:anywhere]'
                                                                    },
                                                                    () => itemName(item(), locale)
                                                                )
                                                            )
                                                        )
                                                    }),
                                                    h('li', { class: 'shrink-0' },
                                                        Button({
                                                            variant: 'ghost',
                                                            size: 'sm',
                                                            leading: 'sparkles',
                                                            class: 'h-full whitespace-nowrap',
                                                            get to()
                                                            {
                                                                const areaNow = area();
                                                                return `/app/shop?for=${ areaNow.id === 'table' ? 'all' : areaNow.id }`;
                                                            },
                                                            children: () => locale.t('shop.collection.more')
                                                        })
                                                    )
                                                )
                                            )
                                        })
                                    ]
                                })
                            )
                        }),
                        Panel({
                            section: true,
                            stack: 'md',
                            labelledBy: 'collection-gifts',
                            children: () => [
                                h('h2', { id: 'collection-gifts', class: 'text-ui-lg font-semibold text-text' },
                                    () => locale.t('shop.collection.gifts')
                                ),
                                Show({
                                    get when() { return given(); },
                                    fallback: () => h('p', { class: 'text-ui-sm text-muted' },
                                        () => locale.t('shop.collection.noGifts')
                                    ),
                                    children: () => h('ul', { class: 'divide-y divide-line' },
                                        For({
                                            get each() { return gifts(); },
                                            key: (gift) => gift.item,
                                            children: (gift) => h('li', { class: 'flex items-center gap-3 py-2.5' },
                                                h('img',
                                                    {
                                                        alt: '',
                                                        width: '64',
                                                        height: '48',
                                                        loading: 'lazy',
                                                        decoding: 'async',
                                                        class: 'block aspect-[4/3] w-16 shrink-0 rounded-control',
                                                        src: () => `/looks/${ gift().item }.svg`
                                                    }
                                                ),
                                                h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                                                    h('span', { class: 'truncate text-ui-sm font-semibold text-text' },
                                                        () => itemName(gift().item, locale)
                                                    ),
                                                    h('span', { class: 'truncate text-ui-xs text-muted', dir: 'auto' },
                                                        () =>
                                                        {
                                                            const giftNow = gift();
                                                            return locale.t(
                                                                'shop.collection.from',
                                                                {
                                                                    name: people.byHandle(giftNow.from ?? '')?.displayName ?? giftNow.from ?? ''
                                                                }
                                                            );
                                                        }
                                                    )
                                                ),
                                                h('span', { class: 'shrink-0 text-ui-xs text-faint' },
                                                    () => when(gift().at)
                                                )
                                            )
                                        })
                                    )
                                })
                            ]
                        }),
                        Show({
                            get when() { return chained().length > 0; },
                            children: () => Panel({
                                section: true,
                                stack: 'md',
                                labelledBy: 'collection-chain',
                                children: () => [
                                    h('h2', { id: 'collection-chain', class: 'text-ui-lg font-semibold text-text' },
                                        () => locale.t('shop.collection.chain')
                                    ),
                                    h('p', { class: 'text-ui-sm text-muted' },
                                        () => locale.t('shop.collection.chainLead')
                                    ),
                                    h('ul', { class: 'divide-y divide-line' },
                                        For({
                                            get each() { return chained(); },
                                            key: (one) => one.item,
                                            children: (one) => h('li',
                                                {
                                                    class: 'flex items-center gap-3 py-2.5',
                                                    'data-chained': () => one().item
                                                },
                                                h('img',
                                                    {
                                                        alt: '',
                                                        width: '64',
                                                        height: '48',
                                                        loading: 'lazy',
                                                        decoding: 'async',
                                                        class: 'block aspect-[4/3] w-16 shrink-0 rounded-control',
                                                        src: () => `/looks/${ one().item }.svg`
                                                    }
                                                ),
                                                h('span',
                                                    {
                                                        class: 'min-w-0 flex-1 truncate text-ui-sm font-semibold text-text'
                                                    },
                                                    () => itemName(one().item, locale)
                                                ),
                                                NftMark({ get mark() { return one().nft; }, class: 'shrink-0' })
                                            )
                                        })
                                    )
                                ]
                            })
                        }),
                        Panel({
                            section: true,
                            stack: 'md',
                            labelledBy: 'collection-orders',
                            children: () => [
                                h('h2', { id: 'collection-orders', class: 'text-ui-lg font-semibold text-text' },
                                    () => locale.t('shop.collection.orders')
                                ),
                                Show({
                                    get when() { return quiet(); },
                                    children: () => h('p', { class: 'text-ui-sm text-muted' },
                                        () => locale.t('shop.collection.noOrders')
                                    )
                                }),
                                Show({
                                    get when() { return ordered(); },
                                    children: () => h('ul', { class: 'divide-y divide-line' },
                                        For({
                                            get each() { return orders(); },
                                            key: (order) => order.id,
                                            children: (order) => h('li', { 'data-order': () => order().id },
                                                OrderRow({ get order() { return order(); } })
                                            )
                                        })
                                    )
                                }),
                                Show({
                                    get when() { return older(); },
                                    children: () => LoadMore({
                                        get label() { return locale.t('shop.collection.older'); },
                                        onMore: () => void shop.older()
                                    })
                                })
                            ]
                        })
                    )
                })
            ]
        });
    });
}
