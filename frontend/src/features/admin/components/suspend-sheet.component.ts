import { untrack, createSignal, createMemo, h, Show, componentScope } from 'azerothjs';

import { SUSPEND_CATEGORIES, type SuspendCategory, type SuspendDays } from '../../../../../backend/src/contract.ts';
import { focusFirstInvalid } from '../../../shared/lib/form.ts';
import { haptic } from '../../../shared/lib/haptics.ts';
import { CATEGORY_WORDS, TERM_WORDS } from '../lib/staff-words.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import Button from '../../../shared/ui/button.component.ts';
import Field from '../../../shared/ui/field.component.ts';
import Segmented from '../../../shared/ui/segmented.component.ts';
import Select from '../../../shared/ui/select.component.ts';
import TextArea from '../../../shared/ui/text-area.component.ts';

export interface SuspendAsk
{
    days: SuspendDays | null;
    category: SuspendCategory;
    reason: string;
}

type Term = '1' | '7' | '30' | 'good';

const TERMS: readonly Term[] = ['1', '7', '30', 'good'];

const TERM_DAYS: Readonly<Record<Term, SuspendDays | null>> = { 1: 1, 7: 7, 30: 30, good: null };

const termOf = (days: SuspendDays | null) => (days === null ? 'good' : TERMS.find((one) => TERM_DAYS[one] === days) ?? '1');

const REASON_MIN = 3;

export default function SuspendSheet(props: OverlayProps & { name: string; guest: boolean; initial?: SuspendAsk })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const first = untrack(() => props.initial);
        const [term, setTerm] = createSignal((first === undefined ? '1' : termOf(first.days)) as Term);
        const [category, setCategory] = createSignal(first?.category ?? '');
        const [why, setWhy] = createSignal(first?.reason ?? '');
        const [whyTold, setWhyTold] = createSignal(null as string | null);
        const [categoryTold, setCategoryTold] = createSignal(null as string | null);
        let sheet: HTMLElement | null = null;
        const days = createMemo(() => TERM_DAYS[term()]);
        const termSaid = createMemo(() =>
        {
            const daysNow = days();
            return locale.t(
                daysNow === null ? 'admin.suspend.term.good' : TERM_WORDS[String(daysNow)] ?? 'admin.suspend.term.good'
            );
        });
        const title = createMemo(() => locale.t('admin.suspend.ask', { name: props.name, term: termSaid() }));
        const lead = createMemo(() => locale.t(props.guest ? 'admin.suspend.askGuest' : 'admin.suspend.askLead'));
        const missing = createMemo(() => categoryTold() !== null);
        const categoryWords = createMemo(() => categoryTold() ?? '');
        const terms = createMemo(() => TERMS.map((id) => ({ id, label: locale.t(`admin.suspend.days.${ id }`) })));
        const categories = createMemo(() => [
            { value: '', label: locale.t('admin.suspend.categoryNone') },
            ...SUSPEND_CATEGORIES.map((one) => ({ value: one, label: locale.t(CATEGORY_WORDS[one] ?? 'report.category.other') }))
        ]);
        const chose = (value: string) =>
        {
            setCategory.set(value);
            setCategoryTold.set(null);
        };

        const typedWhy = (value: string) =>
        {
            setWhy.set(value);
            setWhyTold.set(null);
        };

        const send = () =>
        {
            const reason = why().trim();
            const kind = SUSPEND_CATEGORIES.find((one) => one === category());

            setCategoryTold.set(kind === undefined ? locale.t('admin.suspend.categoryMissing') : null);
            setWhyTold.set(reason.length < REASON_MIN ? locale.t('admin.staff.reasonShort') : null);

            if (kind === undefined || whyTold() !== null)
            {
                focusFirstInvalid(sheet);
                return;
            }

            haptic('warn');

            const ask: SuspendAsk = { days: days(), category: kind, reason };

            props.close(ask);
        };

        return h('div',
            {
                class: 'flex flex-col gap-5 p-5',
                'data-suspend-sheet': true,
                ref: (element: HTMLDivElement) => sheet = element
            },
            h('div', {},
                h('h2', { class: 'title text-ui-xl text-text', 'data-ask': true }, () => title()),
                h('p', { class: 'mt-2 text-ui-base text-muted', 'data-lead': true }, () => lead())
            ),
            h('div', { class: 'flex flex-col gap-1.5' },
                h('span', { class: 'text-ui-sm font-semibold text-text', 'aria-hidden': 'true' },
                    () => locale.t('admin.suspend.howLong')
                ),
                Segmented({
                    block: true,
                    get items() { return terms(); },
                    get value() { return term(); },
                    get label() { return locale.t('admin.suspend.howLong'); },
                    onChange: (id) => setTerm.set(TERMS.find((one) => one === id) ?? '1')
                })
            ),
            h('div', { class: 'flex flex-col gap-1.5', 'data-category': true },
                Select({
                    get label() { return locale.t('admin.suspend.category'); },
                    get value() { return category(); },
                    get options() { return categories(); },
                    get invalid() { return missing(); },
                    get describedBy() { return missing() ? 'admin-suspend-category-error' : undefined; },
                    get onChange() { return chose; }
                }),
                Show({
                    get when() { return missing(); },
                    children: () => h('p',
                        {
                            id: 'admin-suspend-category-error',
                            class: 'text-ui-xs font-medium text-danger',
                            role: 'alert'
                        },
                        () => categoryWords()
                    )
                })
            ),
            Field({
                id: 'admin-suspend-why',
                get label() { return locale.t('admin.staff.reason'); },
                get hint() { return locale.t('admin.staff.reasonHint'); },
                get error() { return whyTold(); },
                children: () => TextArea({
                    id: 'admin-suspend-why',
                    get value() { return why(); },
                    get maxlength() { return 500; },
                    get invalid() { return whyTold() !== null; },
                    get describedBy()
                    {
                        return whyTold() !== null ? 'admin-suspend-why-error' : 'admin-suspend-why-hint';
                    },
                    get onInput() { return typedWhy; }
                })
            }),
            h('div', { class: 'flex flex-col gap-2 sm:flex-row-reverse' },
                Button({
                    variant: 'destructive',
                    block: true,
                    get onClick() { return send; },
                    children: () => locale.t('admin.suspend.confirm')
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
