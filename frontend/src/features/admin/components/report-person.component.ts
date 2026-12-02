import { Link, createMemo, h, Show, componentScope } from 'azerothjs';

import type { AdminReport } from '../../../../../backend/src/contract.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { ROLE_WORDS } from '../lib/staff-words.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import Badge from '../../../shared/ui/badge.component.ts';

export type ReportFace = AdminReport['about'];

export default function ReportPerson(props: { label: string; person: ReportFace; side: 'about' | 'by' })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const handle = createMemo(() => props.person.handle);
        const name = createMemo(() => props.person.displayName);
        const label = createMemo(() => props.label);
        const role = createMemo(() => props.person.staff ?? null);
        const ranked = createMemo(() => role() !== null);
        const roleWord = createMemo(() =>
        {
            const roleNow = role();
            return roleNow === null ? '' : locale.t(ROLE_WORDS[roleNow]);
        });

        return Link({
            to: () => `/admin/people/${ encodeURIComponent(handle()) }`,
            class: 'flex min-h-16 items-center gap-3 rounded-panel border border-line bg-field px-4 py-3 transition-colors duration-150 hover:border-line-strong hover:bg-raised',
            get 'data-side'() { return props.side; },
            children: () => [
                Avatar({ get person() { return props.person; }, size: 'md' }),
                h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                    h('span', { class: 'text-ui-xs font-semibold text-faint' }, () => label()),
                    h('span', { class: 'truncate text-ui-sm font-semibold text-text', dir: 'auto' }, () => name()),
                    h('span', { class: 'truncate text-ui-xs text-muted', dir: 'ltr' }, '@', () => handle())
                ),
                Show({
                    get when() { return ranked(); },
                    children: () => Badge({ get text() { return roleWord(); }, tone: 'accent' })
                }),
                Icon({ name: 'chevron-right', get size() { return 16; }, class: 'icon-flip shrink-0 text-faint' })
            ]
        });
    });
}
