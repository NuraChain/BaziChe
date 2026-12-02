import { untrack, createSignal, createMemo, h, Show, componentScope } from 'azerothjs';

import { LOOKS, SHOP_COLLECTIONS, lookOf } from '../../../../../backend/src/contract.ts';
import { focusFirstInvalid } from '../../../shared/lib/form.ts';
import { collectionName, itemName, kindLabel } from '../../shop/lib/shop.ts';
import '../../../locales/shop-catalogue.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import Button from '../../../shared/ui/button.component.ts';
import Field from '../../../shared/ui/field.component.ts';
import Select from '../../../shared/ui/select.component.ts';
import TextArea from '../../../shared/ui/text-area.component.ts';

export interface GiveAsk
{
    item: string;
    reason: string;
}

const REASON_MIN = 3;

export default function GiveLookSheet(props: OverlayProps & { name: string; owned: string[]; initial?: GiveAsk })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const first = untrack(() => props.initial);
        const [item, setItem] = createSignal(first?.item ?? LOOKS[0].id);
        const [why, setWhy] = createSignal(first?.reason ?? '');
        const [whyTold, setWhyTold] = createSignal(null as string | null);
        let sheet: HTMLElement | null = null;
        const collection = createMemo(() => lookOf(item())?.collection ?? SHOP_COLLECTIONS[0]);
        const collections = createMemo(() => SHOP_COLLECTIONS.map((one) => ({ value: one, label: collectionName(one, locale) })));
        const looks = createMemo(() => LOOKS.filter((one) => one.collection === collection()).map((one) => ({ value: one.id, label: kindLabel(one.kind, locale) })));
        const owned = createMemo(() => props.owned.includes(item()));
        const name = createMemo(() => itemName(item(), locale));
        /** Another collection keeps the kind chosen, so the dice of one collection become the dice of the next. */
        const chooseCollection = (value: string) =>
        {
            const kind = lookOf(item())?.kind;

            setItem.set(LOOKS.find((one) => one.collection === value && one.kind === kind)?.id ?? item());
        };

        const typedWhy = (value: string) =>
        {
            setWhy.set(value);
            setWhyTold.set(null);
        };

        const send = () =>
        {
            const reason = why().trim();

            setWhyTold.set(reason.length < REASON_MIN ? locale.t('admin.staff.reasonShort') : null);

            if (whyTold() !== null)
            {
                focusFirstInvalid(sheet);
                return;
            }

            const ask: GiveAsk = { item: item(), reason };

            props.close(ask);
        };

        return h('div',
            {
                class: 'flex flex-col gap-5 p-5',
                'data-give-sheet': true,
                ref: (element: HTMLDivElement) => sheet = element
            },
            h('div', {},
                h('h2', { class: 'title text-ui-xl text-text' },
                    () => locale.t('admin.look.giveTitle', { name: props.name })
                ),
                h('p', { class: 'mt-2 text-ui-base text-muted' }, () => locale.t('admin.look.giveLead'))
            ),
            h('div', { class: 'grid gap-3 sm:grid-cols-2' },
                Select({
                    get label() { return locale.t('admin.shop.collection'); },
                    get value() { return collection(); },
                    get options() { return collections(); },
                    get onChange() { return chooseCollection; }
                }),
                Select({
                    get label() { return locale.t('admin.shop.column.look'); },
                    get value() { return item(); },
                    get options() { return looks(); },
                    onChange: (value) => setItem.set(value)
                })
            ),
            h('div',
                { class: 'flex items-center gap-3 rounded-tile border border-line bg-sunk p-3', 'data-chosen': true },
                h('img',
                    {
                        alt: '',
                        width: '64',
                        height: '48',
                        class: 'h-12 w-16 shrink-0 rounded-tile border border-line object-cover',
                        src: () => `/looks/${ item() }.svg`
                    }
                ),
                h('div', { class: 'flex min-w-0 flex-col gap-0.5' },
                    h('span', { class: 'text-ui-sm font-semibold text-text', 'data-name': true }, () => name()),
                    Show({
                        get when() { return owned(); },
                        children: () => h('span', { class: 'text-ui-xs text-gold', 'data-owned': true },
                            () => locale.t('admin.look.owned')
                        )
                    })
                )
            ),
            Field({
                id: 'admin-give-why',
                get label() { return locale.t('admin.staff.reason'); },
                get hint() { return locale.t('admin.staff.reasonHint'); },
                get error() { return whyTold(); },
                children: () => TextArea({
                    id: 'admin-give-why',
                    get value() { return why(); },
                    get maxlength() { return 500; },
                    get invalid() { return whyTold() !== null; },
                    get describedBy() { return whyTold() !== null ? 'admin-give-why-error' : 'admin-give-why-hint'; },
                    get onInput() { return typedWhy; }
                })
            }),
            h('div', { class: 'flex flex-col gap-2 sm:flex-row-reverse' },
                Button({
                    variant: 'primary',
                    block: true,
                    get disabled() { return owned(); },
                    get onClick() { return send; },
                    children: () => locale.t('admin.look.confirm')
                }),
                Button({
                    variant: 'ghost',
                    block: true,
                    onClick: () => props.close(null),
                    children: () => locale.t('common.cancel')
                })
            )
        );
    });
}
