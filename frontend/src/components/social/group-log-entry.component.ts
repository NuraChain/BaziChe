import { createMemo, h, For, componentScope } from 'azerothjs';

import { groupLogParts } from '../../lib/group-words.ts';
import type { GroupLogRow } from '../../stores/group-admin.store.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import When from '../../shared/ui/when.component.ts';

/** One row of a group's log: what was done as a sentence, each handle set apart, and when, exact under a pointer. */
export default function GroupLogEntry(props: { row: GroupLogRow })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const parts = createMemo(() => groupLogParts(props.row, locale));
        const at = createMemo(() => props.row.at);

        return h('div', { class: 'flex flex-col gap-1 px-3 py-3' },
            h('p', { class: 'text-ui-sm text-text' },
                For({
                    get each() { return parts(); },
                    key: (part) => String(part.at),
                    children: (part) => h('span',
                        {
                            class: () => part().handle ? 'font-semibold' : '',
                            dir: () => part().handle ? 'ltr' : undefined
                        },
                        () => part().text
                    )
                })
            ),
            h('span', { class: 'text-ui-xs text-faint' }, When({ get at() { return at(); } }))
        );
    });
}
