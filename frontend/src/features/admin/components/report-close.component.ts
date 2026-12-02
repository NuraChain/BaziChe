import { createSignal, createMemo, h, Show, componentScope } from 'azerothjs';

import type { ReportOutcome, ReportStatus } from '../../../../../backend/src/contract.ts';
import { focusFirstInvalid } from '../../../shared/lib/form.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Button from '../../../shared/ui/button.component.ts';
import Field from '../../../shared/ui/field.component.ts';
import Panel from '../../../shared/ui/panel.component.ts';
import TextArea from '../../../shared/ui/text-area.component.ts';

const REASON_MIN = 3;

export default function ReportClose(props: { status: ReportStatus; onClose: (outcome: ReportOutcome, reason: string) => Promise<boolean> })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const [why, setWhy] = createSignal('');
        const [whyTold, setWhyTold] = createSignal(null as string | null);
        let form: HTMLElement | null = null;
        const reviewable = createMemo(() => props.status !== 'reviewed');
        const actionable = createMemo(() => props.status !== 'actioned');
        const typed = (value: string) =>
        {
            setWhy.set(value);
            setWhyTold.set(null);
        };

        const close = async (outcome: ReportOutcome) =>
        {
            const reason = why().trim();

            setWhyTold.set(reason.length < REASON_MIN ? locale.t('admin.staff.reasonShort') : null);

            if (whyTold() !== null)
            {
                focusFirstInvalid(form);
                return;
            }

            if (await props.onClose(outcome, reason))
            {
                setWhy.set('');
            }
        };

        return Panel({
            pad: 'md',
            stack: 'md',
            labelledBy: 'report-close',
            children: () => [
                h('div', { class: 'flex flex-col gap-1' },
                    h('h2', { id: 'report-close', class: 'text-ui-md font-semibold text-text' },
                        () => locale.t('admin.report.close')
                    ),
                    h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('admin.report.closeLead'))
                ),
                h('div', { ref: (element: HTMLDivElement) => form = element },
                    Field({
                        id: 'admin-report-why',
                        get label() { return locale.t('admin.staff.reason'); },
                        get hint() { return locale.t('admin.staff.reasonHint'); },
                        get error() { return whyTold(); },
                        children: () => TextArea({
                            id: 'admin-report-why',
                            class: 'max-w-xl',
                            get value() { return why(); },
                            get maxlength() { return 500; },
                            get invalid() { return whyTold() !== null; },
                            get describedBy()
                            {
                                return whyTold() !== null ? 'admin-report-why-error' : 'admin-report-why-hint';
                            },
                            get onInput() { return typed; }
                        })
                    })
                ),
                h('div', { class: 'flex flex-wrap gap-2', 'data-outcomes': true },
                    Show({
                        get when() { return reviewable(); },
                        children: () => Button({
                            variant: 'outline',
                            onClick: () => void close('reviewed'),
                            children: () => locale.t('admin.report.reviewed')
                        })
                    }),
                    Show({
                        get when() { return actionable(); },
                        children: () => Button({
                            variant: 'primary',
                            onClick: () => void close('actioned'),
                            children: () => locale.t('admin.report.actioned')
                        })
                    })
                )
            ]
        });
    });
}
