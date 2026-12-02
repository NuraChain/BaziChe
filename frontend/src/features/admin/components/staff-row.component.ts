import { createMemo, h, Show, componentScope } from 'azerothjs';

import type { StaffRole } from '../../../../../backend/src/contract.ts';
import type { StaffList } from '../../../../../backend/src/contract.ts';
import { ROLE_WORDS } from '../lib/staff-words.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import type { Tone } from '../../../shared/ui/variants.ts';
import When from '../../../shared/ui/when.component.ts';

export type StaffMember = StaffList['members'][number];

const ROLE_TONE: Record<StaffRole, Tone> = {
    owner: 'gold',
    'co-owner': 'gold',
    admin: 'accent',
    moderator: 'neutral'
};

export default function StaffRow(props: { member: StaffMember; changeable: boolean; onChange: (member: StaffMember) => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const changeable = createMemo(() => props.changeable);
        const grantedBy = createMemo(() => props.member.grantedBy ?? '');
        const grantedAt = createMemo(() => props.member.grantedAt ?? '');
        const granted = createMemo(() => grantedBy() !== '' && grantedAt() !== '');

        return h('div',
            {
                class: 'flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3',
                'data-member': () => props.member.handle,
                'data-role': () => props.member.role
            },
            h('div', { class: 'flex min-w-48 flex-1 items-center gap-3' },
                Avatar({ get person() { return props.member; }, size: 'md' }),
                h('div', { class: 'flex min-w-0 flex-1 flex-col' },
                    h('span', { class: 'truncate text-ui-sm font-semibold text-text', dir: 'auto' },
                        () => props.member.displayName
                    ),
                    h('span', { class: 'truncate text-ui-xs text-muted', dir: 'ltr' }, '@', () => props.member.handle),
                    Show({
                        get when() { return granted(); },
                        children: () => h('p', { class: 'facts text-ui-xs text-faint', 'data-made': true },
                            h('span', { class: 'flex min-w-0 gap-1' },
                                h('span', {}, () => locale.t('admin.staff.by')),
                                h('span', { class: 'truncate', dir: 'ltr', 'data-by': true }, () => grantedBy())
                            ),
                            When({ get at() { return grantedAt(); } })
                        )
                    })
                )
            ),
            h('div', { class: 'ms-auto flex shrink-0 items-center gap-2', 'data-acts': true },
                Badge({
                    get text() { return locale.t(ROLE_WORDS[props.member.role]); },
                    get tone() { return ROLE_TONE[props.member.role]; }
                }),
                Show({
                    get when() { return changeable(); },
                    children: () => Button({
                        variant: 'outline',
                        size: 'sm',
                        get label() { return locale.t('admin.staff.changeLabel', { name: props.member.displayName }); },
                        onClick: () => props.onChange(props.member),
                        children: () => locale.t('admin.staff.change')
                    })
                })
            )
        );
    });
}
