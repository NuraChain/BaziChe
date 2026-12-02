import { createMemo, Show, h, componentScope } from 'azerothjs';

import { useLocale } from '../../stores/locale.store.ts';

export default function TabCount(props: { count: number | undefined })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const counted = createMemo(() => (props.count ?? 0) > 0);
        const said = createMemo(() => locale.n(props.count ?? 0));

        return Show({
            get when() { return counted(); },
            children: () => h('span', { class: 'tally rounded-full bg-raised px-1.5 text-ui-2xs text-muted' },
                () => said()
            )
        });
    });
}
