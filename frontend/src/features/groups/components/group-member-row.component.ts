import { createMemo, h, Show, componentScope } from 'azerothjs';

import type { GroupSummary } from '../../../shared/api/api.ts';
import { mayOn, type GroupAct } from '../../../../../backend/src/contract.ts';
import type { GroupMember } from '../stores/group-admin.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import FriendRow from '../../social/components/friend-row.component.ts';

const GOVERNED: readonly GroupAct[] = ['remove', 'ban', 'mute', 'moderators', 'admins', 'transfer'];

/**
 * One member of a group: the person, pressed for the sheet about them, their place as a badge and,
 * to the staff, a mute; and a way to manage them for a reader who may act on them at all, asked of
 * the one function the server asks.
 */
export default function GroupMemberRow(props: {
    member: GroupMember;
    group: GroupSummary;
    onManage: (member: GroupMember) => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const role = createMemo(() => props.member.role);
        const staffed = createMemo(() => role() !== 'member');
        const muted = createMemo(() => props.member.muted !== undefined);
        const standing = createMemo(() => ({ role: props.group.role ?? null, rights: props.group.rights ?? [], muted: props.group.muted !== undefined }));
        const manageable = createMemo(() => GOVERNED.some((act) => mayOn(standing(), props.group.switches, act, role())));
        const since = createMemo(() => locale.relative(Date.parse(props.member.joinedAt), { style: 'short' }));

        return FriendRow({
            get person() { return props.member.person; },
            get subtitle() { return locale.t('groups.joinedWhen', { when: since() }); },
            get actions()
            {
                return h('span', { class: 'flex items-center gap-1.5' },
                    Show({
                        get when() { return muted(); },
                        children: () => Badge({
                            dot: true,
                            get text() { return locale.t('groups.mutedBadge'); },
                            tone: 'gold',
                            size: 'sm'
                        })
                    }),
                    Show({
                        get when() { return staffed(); },
                        children: () => Badge({
                            get text() { return locale.t(`groups.role.${ role() }`); },
                            get tone() { return role() === 'owner' ? 'gold' : 'accent'; },
                            variant: 'soft',
                            size: 'sm'
                        })
                    }),
                    Show({
                        get when() { return manageable(); },
                        children: () => IconButton({
                            icon: 'more',
                            get label() { return locale.t('groups.manage', { name: props.member.person.displayName }); },
                            variant: 'ghost',
                            size: 'sm',
                            onClick: () => props.onManage(props.member)
                        })
                    })
                );
            }
        });
    });
}
