import { useHead, createMemo, createSignal, onMount, h, Show, For, componentScope } from 'azerothjs';

import { FEATURED_FIRST, LOOKS, SHOP_COLLECTIONS, type ShopCollection } from '../../../../backend/src/contract.ts';
import Page from '../../shared/ui/page.component.ts';
import PageHeader from '../../shared/ui/page-header.component.ts';
import LazyLabTables from '../../components/shop/lazy-lab-tables.component.ts';
import LookCard from '../../components/shop/look-card.component.ts';
import FriendRow from '../../features/social/components/friend-row.component.ts';
import ProfileHeader from '../../features/social/components/profile-header.component.ts';
import Button from '../../shared/ui/button.component.ts';
import FilterBar from '../../shared/ui/filter-bar.component.ts';
import SectionHeading from '../../shared/ui/section-heading.component.ts';
import { GAMES } from '../../data/games.ts';
import { openLook } from '../../lib/look-sheet.ts';
import { useAddress } from '../../lib/page-param.ts';
import { SHOP_FILTERS, collectionName, isShopFilter, kindsFor } from '../../lib/shop.ts';
import '../../locales/shop-catalogue.ts';
import { useAccount } from '../../features/account/stores/account.store.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import { useShop } from '../../stores/shop.store.ts';

const isCollection = (word: string): word is ShopCollection => (SHOP_COLLECTIONS as readonly string[]).includes(word);

export default function LabPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const shop = useShop();
        const account = useAccount();
        const address = useAddress();

        useHead({ title: () => locale.t('shop.lab.title') });
        const asked = createMemo(() => address.text('collection'));
        const featured = createMemo(() => shop.state()?.featured ?? FEATURED_FIRST);
        const collection = createMemo(() =>
        {
            const askedNow = asked();
            return isCollection(askedNow) ? askedNow : featured();
        });
        const name = createMemo(() => collectionName(collection(), locale));
        const word = createMemo(() => address.text('for'));
        const filter = createMemo(() =>
        {
            const wordNow = word();
            return isShopFilter(wordNow) ? wordNow : 'all';
        });
        const looks = createMemo(() => LOOKS.filter((look) => look.collection === collection() && kindsFor(filter()).includes(look.kind)).map((look) => look.id));
        const collections = createMemo(() => SHOP_COLLECTIONS.map((id) => ({ id, label: collectionName(id, locale) })));
        const areas = createMemo(() => SHOP_FILTERS.map((id) => ({
            id,
            label: id === 'all' ? locale.t('shop.for.all') : id === 'profile' ? locale.t('shop.for.profile') : locale.t(GAMES.find((game) => game.id === id)?.nameKey ?? 'shop.for.all')
        })));
        const me = createMemo(() => account.user());
        const seen = createMemo(() => me() !== null);
        const [round, setRound] = createSignal(0);
        const showing = createMemo(() => me() === null ? [] : [`${ collection() }:${ round() }`]);
        const worn = createMemo(() =>
        {
            const meNow = me();
            const collectionNow = collection();
            return meNow === null
                ? null
                : { ...meNow, deco: `decoration.${ collectionNow }`, nameplate: `nameplate.${ collectionNow }` };
        });
        const see = async (item: string) =>
        {
            address.write({ item });
            await openLook(item);
            address.write({ item: '' });
        };
        onMount(() => {
            const item = address.text('item');

            if (item !== '')
            {
                void see(item);
            }

            return shop.listen();
        });

        return Page({
            get label() { return locale.t('shop.lab.title'); },
            children: () => [
                PageHeader({
                    get title() { return locale.t('shop.lab.title'); },
                    get lead() { return locale.t('shop.lab.lead'); },
                    get actions()
                    {
                        return Button({
                            variant: 'outline',
                            leading: 'bag',
                            to: '/app/shop',
                            children: () => locale.t('shop.title')
                        });
                    }
                }),
                h('div', { class: 'flex flex-col gap-8' },
                    FilterBar({
                        get items() { return collections(); },
                        get value() { return collection(); },
                        get label() { return locale.t('shop.lab.collections'); },
                        onChange: (id) => address.write({ collection: id === featured() ? '' : id })
                    }),
                    Show({
                        get when() { return seen(); },
                        children: () => h('section', { 'aria-labelledby': 'lab-profile', 'data-lab-profile': () => collection() },
                            SectionHeading({
                                id: 'lab-profile',
                                get title() { return locale.t('shop.lab.profile'); },
                                get actions()
                                {
                                    return Button({
                                        variant: 'ghost',
                                        size: 'sm',
                                        leading: 'refresh',
                                        onClick: () => setRound(__p => __p + (1)),
                                        children: () => locale.t('shop.lab.again')
                                    });
                                }
                            }),
                            For({
                                get each() { return showing(); },
                                key: (one) => one,
                                children: (one) => h('div', { class: 'flex flex-col gap-4', 'data-round': () => one() },
                                    ProfileHeader({
                                        get person() { return worn()!; },
                                        get presence() { return null; },
                                        get stats() { return []; },
                                        get theme() { return `theme.${ collection() }`; },
                                        get effect() { return `effect.${ collection() }`; },
                                        preview: true
                                    }),
                                    h('div', { class: 'flex flex-col gap-2' },
                                        h('p', { class: 'text-ui-sm font-semibold text-muted' },
                                            () => locale.t('shop.lab.inLists')
                                        ),
                                        h('div', { class: 'rounded-panel border border-line bg-field' },
                                            FriendRow({ get person() { return worn()!; } })
                                        )
                                    )
                                )
                            }),
                            h('p', { class: 'mt-3 text-ui-xs text-faint' }, () => locale.t('shop.lab.trying'))
                        )
                    }),
                    LazyLabTables({ get collection() { return collection(); } }),
                    h('section', { 'aria-labelledby': 'lab-looks', 'data-lab-looks': () => collection() },
                        SectionHeading({
                            id: 'lab-looks',
                            get title() { return locale.t('shop.lab.looks', { collection: name() }); }
                        }),
                        FilterBar({
                            get items() { return areas(); },
                            get value() { return filter(); },
                            get label() { return locale.t('shop.lab.title'); },
                            onChange: (id) => address.write({ for: id === 'all' ? '' : id })
                        }),
                        h('ul', { class: 'mt-4 grid grid-cols-2 gap-3 @xl:grid-cols-3 @3xl:grid-cols-4' },
                            For({
                                get each() { return looks(); },
                                key: (item) => item,
                                children: (item) => h('li', { class: 'min-w-0' },
                                    LookCard({ get item() { return item(); }, onOpen: (picked) => void see(picked) })
                                )
                            })
                        )
                    )
                )
            ]
        });
    });
}
