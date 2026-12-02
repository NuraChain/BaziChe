import { createMemo, h, componentScope } from 'azerothjs';

import { useLocale } from '../../stores/locale.store.ts';
import Tooltip from '../ui/tooltip.component.ts';

export default function When(props: { at: string; said?: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const exact = createMemo(() => props.at === '' ? '' : locale.date(Date.parse(props.at), { dateStyle: 'long', timeStyle: 'short' }));
        const shown = createMemo(() => props.said ?? (props.at === '' ? '' : locale.relative(Date.parse(props.at))));

        return Tooltip({
            get label() { return exact(); },
            children: () => h('time', { 'data-when': true, datetime: () => props.at }, () => shown())
        });
    });
}
