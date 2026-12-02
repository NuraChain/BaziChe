import { createMemo, h, Show, componentScope } from 'azerothjs';

import { LOOKS, SHOP_COLLECTIONS, lookOf } from '../../../../../backend/src/contract.ts';
import { collectionName, kindLabel } from '../../shop/lib/shop.ts';
import '../../../locales/shop-catalogue.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Select from '../../../shared/ui/select.component.ts';

/** A look of the catalogue chosen by its collection and then its kind, or none where `none` names that choice. */
export default function LookPicker(props: { label: string; value: string | null; none?: string; disabled?: boolean; invalid?: boolean; describedBy?: string; onChange: (value: string | null) => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const collection = createMemo(() => props.value === null ? '' : lookOf(props.value)?.collection ?? '');
        const collections = createMemo(() => [
            ...(props.none === undefined ? [] : [{ value: '', label: props.none }]),
            ...SHOP_COLLECTIONS.map((one) => ({ value: one, label: collectionName(one, locale) }))
        ]);
        const looks = createMemo(() => LOOKS.filter((one) => one.collection === collection()).map((one) => ({ value: one.id, label: kindLabel(one.kind, locale) })));
        const chosen = createMemo(() => props.value !== null);
        /** Another collection keeps the kind chosen, so the dice of one collection become the dice of the next. */
        const chooseCollection = (value: string) =>
        {
            const kind = props.value === null ? undefined : lookOf(props.value)?.kind;
            const inIt = LOOKS.filter((one) => one.collection === value);

            props.onChange(value === '' ? null : (inIt.find((one) => one.kind === kind) ?? inIt[0]).id);
        };

        return h('div', { class: 'grid gap-3 sm:grid-cols-2', 'data-look-picker': true },
            Select({
                get label() { return props.label; },
                get value() { return collection(); },
                get options() { return collections(); },
                get disabled() { return props.disabled; },
                get invalid() { return props.invalid; },
                get describedBy() { return props.describedBy; },
                get onChange() { return chooseCollection; }
            }),
            Show({
                get when() { return chosen(); },
                children: () => Select({
                    get label() { return locale.t('admin.shop.column.look'); },
                    get value() { return props.value ?? ''; },
                    get options() { return looks(); },
                    get disabled() { return props.disabled; },
                    onChange: (value) => props.onChange(value)
                })
            })
        );
    });
}
