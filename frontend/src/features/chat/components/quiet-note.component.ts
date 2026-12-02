import { createMemo, h, componentScope } from 'azerothjs';

import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Icon from '../../../shared/icons/icon.component.ts';

/** Where nothing can be written: a table whose host keeps it quiet, or a group the reader may only read. */
export default function QuietNote(props: { class?: string; title?: string; lead?: string } = {})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const title = createMemo(() => props.title ?? locale.t('play.table.quiet'));
        const lead = createMemo(() => props.lead ?? locale.t('play.table.quietLead'));

        return h('div',
            {
                role: 'status',
                'data-quiet': true,
                class: () => [ 'flex items-start gap-3 rounded-tile border border-line bg-sunk px-3 py-2.5', props.class ?? '' ].filter(Boolean).join(' ')
            },
            h('span', { class: 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-raised text-muted' },
                Icon({ name: 'chat-off', get size() { return 16; } })
            ),
            h('span', { class: 'flex min-w-0 flex-col gap-0.5' },
                h('span', { class: 'text-ui-sm font-semibold text-text' }, () => title()),
                h('span', { class: 'text-ui-xs text-muted' }, () => lead())
            )
        );
    });
}
