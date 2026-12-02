import { createMemo, h, Show, For, componentScope } from 'azerothjs';

import { OWNED_VIA, type OwnedVia } from '../../../../../backend/src/contract.ts';
import { pagingFor, visible } from '../../../shared/lib/pagination.ts';
import { useAddress, usePageParams } from '../../../shared/lib/page-param.ts';
import { itemName } from '../../shop/lib/shop.ts';
import type { MessageKey } from '../../../locales/en.ts';
import '../../../locales/shop-catalogue.ts';
import { useDevice } from '../../../shared/stores/device.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import FilterBar from '../../../shared/ui/filter-bar.component.ts';
import Pagination from '../../../shared/ui/pagination.component.ts';
import Panel from '../../../shared/ui/panel.component.ts';
import PersonLook, { type AdminLook } from './person-look.component.ts';
import ReasonSheet from './reason-sheet.component.ts';

const VIA_WORDS: Readonly<Record<OwnedVia | 'all', MessageKey>> = {
    all: 'admin.person.looks.all',
    purchase: 'admin.person.looks.purchase',
    gift: 'admin.person.looks.gift',
    grant: 'admin.person.looks.grant',
    reward: 'admin.person.looks.reward'
};

const NONE: Readonly<Record<OwnedVia, number>> = { purchase: 0, gift: 0, grant: 0, reward: 0 };

const LOOKS_PAGE = 20;

export default function PersonLooks(props: { looks: AdminLook[]; name: string; mayTake: boolean; onTake: (look: AdminLook, reason: string) => Promise<boolean> })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const overlay = useOverlay();
        const device = useDevice();
        const address = useAddress();
        const pages = usePageParams(['page']);
        const kept = new Map<string, string>();
        const via = createMemo(() => OWNED_VIA.find((one) => one === address.text('via')) ?? 'all');
        const owns = createMemo(() => props.looks.length > 0);
        const counts = createMemo(() => props.looks.reduce((all, look) => ({ ...all, [look.via]: all[look.via] + 1 }), NONE));
        const ways = createMemo(() => OWNED_VIA.filter((way) => counts()[way] > 0 || way === via()));
        const filtering = createMemo(() => ways().length > 1);
        const filters = createMemo(() => [
            { id: 'all', label: locale.t(VIA_WORDS.all), count: props.looks.length },
            ...ways().map((way) => ({ id: way, label: locale.t(VIA_WORDS[way]), count: counts()[way] }))
        ]);
        const chosen = createMemo(() => via() === 'all' ? props.looks : props.looks.filter((look) => look.via === via()));
        const found = createMemo(() => chosen().length > 0);
        const paging = createMemo(() => pagingFor(device.posture() === 'phone'));
        const page = createMemo(() => pages.page('page'));
        const shown = createMemo(() => visible(chosen(), LOOKS_PAGE, page(), paging()));
        const choose = (id: string) =>
        {
            pages.reset({ via: id === 'all' ? '' : id });
        };

        const take = async (look: AdminLook) =>
        {
            const typed = kept.get(look.item);
            const reason = await overlay.open(
                ReasonSheet,
                {
                    title: locale.t('admin.look.takeAsk', { look: itemName(look.item, locale), name: props.name }),
                    lead: locale.t('admin.look.takeLead'),
                    confirm: locale.t('admin.look.takeConfirm'),
                    destructive: true,
                    ...(typed === undefined ? {} : { initial: typed })
                },
                { label: locale.t('admin.look.takeTitle') }
            ).closed;

            if (typeof reason !== 'string')
            {
                return;
            }

            if (await props.onTake(look, reason))
            {
                kept.delete(look.item);
            }
            else
            {
                kept.set(look.item, reason);
            }
        };

        return Panel({
            pad: 'md',
            stack: 'sm',
            labelledBy: 'person-looks',
            children: () => [
                h('h2', { id: 'person-looks', class: 'text-ui-md font-semibold text-text' },
                    () => locale.t('admin.person.looks')
                ),
                Show({
                    get when() { return owns(); },
                    fallback: () => h('p', { class: 'text-ui-sm text-muted', 'data-looks': 'none' },
                        () => locale.t('admin.person.looks.none')
                    ),
                    children: () => [
                        Show({
                            get when() { return filtering(); },
                            children: () => FilterBar({
                                get items() { return filters(); },
                                get value() { return via(); },
                                get label() { return locale.t('admin.person.looks.filter'); },
                                get onChange() { return choose; }
                            })
                        }),
                        Show({
                            get when() { return found(); },
                            fallback: () => h('p', { class: 'text-ui-sm text-muted', 'data-looks': 'none-found' },
                                () => locale.t('admin.person.looks.noneFound')
                            ),
                            children: () => [
                                h('ul', { class: 'divide-y divide-line', 'data-looks': true },
                                    For({
                                        get each() { return shown(); },
                                        key: (one) => one.item,
                                        children: (look) => h('li', {},
                                            PersonLook({
                                                get look() { return look(); },
                                                get mayTake() { return props.mayTake; },
                                                onTake: () => void take(look())
                                            })
                                        )
                                    })
                                ),
                                Pagination({
                                    get total() { return chosen().length; },
                                    get size() { return LOOKS_PAGE; },
                                    get page() { return page(); },
                                    get mode() { return paging(); },
                                    get label() { return locale.t('admin.person.looks'); },
                                    onPage: (next) => pages.turn('page', next)
                                })
                            ]
                        })
                    ]
                })
            ]
        });
    });
}
