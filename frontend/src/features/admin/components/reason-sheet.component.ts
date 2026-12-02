import { untrack, createSignal, createMemo, h, Show, componentScope } from 'azerothjs';

import { focusFirstInvalid } from '../../../shared/lib/form.ts';
import { haptic } from '../../../shared/lib/haptics.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import Button from '../../../shared/ui/button.component.ts';
import Field from '../../../shared/ui/field.component.ts';
import TextArea from '../../../shared/ui/text-area.component.ts';

const REASON_MIN = 3;

export default function ReasonSheet(props: OverlayProps & {
    title: string;
    lead?: string;
    confirm: string;
    destructive?: boolean;
    initial?: string;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const [why, setWhy] = createSignal(untrack(() => props.initial ?? ''));
        const [told, setTold] = createSignal(null as string | null);
        let sheet: HTMLElement | null = null;
        const led = createMemo(() => props.lead !== undefined);
        const lead = createMemo(() => props.lead ?? '');
        const typed = (value: string) =>
        {
            setWhy.set(value);
            setTold.set(null);
        };

        const send = () =>
        {
            const reason = why().trim();

            if (reason.length < REASON_MIN)
            {
                setTold.set(locale.t('admin.staff.reasonShort'));
                focusFirstInvalid(sheet);
                return;
            }

            if (props.destructive === true)
            {
                haptic('warn');
            }

            props.close(reason);
        };

        return h('div', { class: 'flex flex-col gap-5 p-5', ref: (element: HTMLDivElement) => sheet = element },
            h('div', {},
                h('h2', { class: 'title text-ui-xl text-text' }, () => props.title),
                Show({
                    get when() { return led(); },
                    children: () => h('p', { class: 'mt-2 text-ui-base text-muted' }, () => lead())
                })
            ),
            Field({
                id: 'admin-reason',
                get label() { return locale.t('admin.staff.reason'); },
                get hint() { return locale.t('admin.staff.reasonHint'); },
                get error() { return told(); },
                children: () => TextArea({
                    id: 'admin-reason',
                    get value() { return why(); },
                    get maxlength() { return 500; },
                    get invalid() { return told() !== null; },
                    get describedBy() { return told() !== null ? 'admin-reason-error' : 'admin-reason-hint'; },
                    get onInput() { return typed; }
                })
            }),
            h('div', { class: 'flex flex-col gap-2 sm:flex-row-reverse' },
                Button({
                    get variant() { return props.destructive === true ? 'destructive' : 'primary'; },
                    block: true,
                    get onClick() { return send; },
                    children: () => props.confirm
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
