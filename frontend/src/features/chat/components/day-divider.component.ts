import { createMemo, h, componentScope } from 'azerothjs';

import { dayKindOf } from '../lib/thread.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

export default function DayDivider(props: { at: number })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const kind = createMemo(() => dayKindOf(props.at, runtime().clock.now()));
        const label = createMemo(() => { const kindNow = kind(); return kindNow === 'older'
            ? locale.date(props.at, { weekday: 'long', day: 'numeric', month: 'long' })
            : locale.t(kindNow === 'today' ? 'chat.day.today' : 'chat.day.yesterday'); });

        return h('div',
            { class: 'sticky top-2 z-10 flex justify-center py-2', role: 'separator', 'aria-label': () => label() },
            h('span',
                {
                    class: 'rounded-full border border-line bg-lifted/90 px-3 py-1 text-ui-2xs font-semibold text-muted shadow-1 backdrop-blur-sm',
                    'aria-hidden': 'true'
                },
                () => label()
            )
        );
    });
}
