import { createMemo, createSignal, h, Show, For, componentScope } from 'azerothjs';

import type { GroupSummary } from '../../../shared/api/api.ts';
import { GROUP_RIGHTS, MUTE_HOURS, mayOn, type GroupRight } from '../../../../../backend/src/contract.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { whyGroup } from '../lib/group-refusal.ts';
import { useGroupAdmin, type GroupMember } from '../stores/group-admin.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay, type OverlayProps } from '../../../shared/stores/overlay.store.ts';
import ConfirmSheet from '../../../shared/ui/confirm-sheet.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import SheetHeader from '../../../shared/ui/sheet-header.component.ts';
import Toggle from '../../../shared/ui/switch.component.ts';

/**
 * What can be done about one member of a group, by whoever opened it, and nothing they may not do:
 * every row is asked of the one function the server asks.
 *
 * An admin's rights are chosen here, a switch each, and saved together; a mute is chosen by how long;
 * removing, banning and handing the group on each ask first. Whatever is chosen is shown at once in
 * the members behind the sheet, and taken back with the refusal's words if the server says no.
 */
export default function GroupMemberSheet(props: OverlayProps & { member: GroupMember; group: GroupSummary })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const admin = useGroupAdmin();
        const overlay = useOverlay();
        const name = createMemo(() => props.member.person.displayName);
        const handle = createMemo(() => props.member.person.handle);
        const role = createMemo(() => props.member.role);
        const standing = createMemo(() => ({ role: props.group.role ?? null, rights: props.group.rights ?? [], muted: props.group.muted !== undefined }));
        const switches = createMemo(() => props.group.switches);
        const toAdmin = createMemo(() =>
        {
            const roleNow = role();
            return roleNow !== 'admin' && mayOn(standing(), switches(), 'admins', roleNow);
        });
        const toModerator = createMemo(() =>
        {
            const roleNow = role();
            return roleNow === 'member' && mayOn(standing(), switches(), 'moderators', roleNow);
        });
        const unmakeAdmin = createMemo(() =>
        {
            const roleNow = role();
            return roleNow === 'admin' && mayOn(standing(), switches(), 'admins', roleNow);
        });
        const unmakeModerator = createMemo(() =>
        {
            const roleNow = role();
            return roleNow === 'moderator' && mayOn(standing(), switches(), 'moderators', roleNow);
        });
        const choosesRights = createMemo(() => toAdmin() || unmakeAdmin());
        const muting = createMemo(() => mayOn(standing(), switches(), 'mute', role()));
        const muted = createMemo(() => props.member.muted !== undefined);
        const removing = createMemo(() => mayOn(standing(), switches(), 'remove', role()));
        const banning = createMemo(() => mayOn(standing(), switches(), 'ban', role()));
        const handing = createMemo(() => mayOn(standing(), switches(), 'transfer', role()));
        const [rights, setRights] = createSignal<GroupRight[]>([...(props.member.rights ?? [])]);
        const rightsMoved = createMemo(() => [...rights()].sort().join(',') !== [...(props.member.rights ?? [])].sort().join(','));
        /** Closes the sheet first, so the change is seen on the list behind it at the press. */
        const done = (work: Promise<unknown>, said: string) =>
        {
            props.close(true);
            void attempt(work, said, whyGroup);
        };

        const flip = (right: GroupRight, on: boolean) =>
        {
            setRights.set(on ? [...rights().filter((one) => one !== right), right] : rights().filter((one) => one !== right));
        };

        const asked = async (title: string, lead: string, confirm: string) =>
            (await overlay.open(ConfirmSheet, { title, lead, confirm, destructive: true }, { label: title }).closed) === true;

        const remove = async () =>
        {
            if (await asked(locale.t('groups.removeTitle', { name: name() }), locale.t('groups.removeLead'), locale.t('groups.remove')))
            {
                done(admin.remove(handle()), locale.t('groups.removed', { name: name() }));
            }
        };

        const ban = async () =>
        {
            if (await asked(locale.t('groups.banTitle', { name: name() }), locale.t('groups.banLead', { name: name() }), locale.t('groups.ban')))
            {
                done(admin.ban(handle()), locale.t('groups.bannedToast', { name: name() }));
            }
        };

        const handOn = async () =>
        {
            if (await asked(locale.t('groups.makeOwnerTitle', { name: name() }), locale.t('groups.makeOwnerLead', { name: name(), group: props.group.name }), locale.t('groups.makeOwner')))
            {
                done(admin.handOn(handle()), locale.t('groups.ownerToast', { name: name() }));
            }
        };

        return h('div', { class: 'flex flex-col gap-5 p-5' },
            SheetHeader({
                get title() { return locale.t('groups.manage', { name: name() }); },
                onClose: () => props.close(false)
            }),
            h('div', { class: 'flex flex-col gap-2' },
                Show({
                    get when() { return toModerator(); },
                    children: () => Button({
                        variant: 'secondary',
                        block: true,
                        leading: 'shield',
                        onClick: () => done(
                            admin.setRole(handle(), 'moderator'),
                            locale.t('groups.madeModerator', { name: name() })
                        ),
                        children: () => locale.t('groups.makeModerator')
                    })
                }),
                Show({
                    get when() { return unmakeModerator(); },
                    children: () => Button({
                        variant: 'outline',
                        block: true,
                        onClick: () => done(
                            admin.setRole(handle(), 'member'),
                            locale.t('groups.madeMember', { name: name() })
                        ),
                        children: () => locale.t('groups.unmakeModerator')
                    })
                }),
                Show({
                    get when() { return unmakeAdmin(); },
                    children: () => Button({
                        variant: 'outline',
                        block: true,
                        onClick: () => done(
                            admin.setRole(handle(), 'member'),
                            locale.t('groups.madeMember', { name: name() })
                        ),
                        children: () => locale.t('groups.unmakeAdmin')
                    })
                })
            ),
            Show({
                get when() { return choosesRights(); },
                children: () => h('section', { class: 'flex flex-col gap-2', 'aria-labelledby': 'group-rights' },
                    h('h3', { id: 'group-rights', class: 'text-ui-md font-semibold text-text' },
                        () => locale.t('groups.rightsTitle', { name: name() })
                    ),
                    h('div',
                        { class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-3' },
                        For({
                            get each() { return [...GROUP_RIGHTS]; },
                            key: (right) => right,
                            children: (right) => h('div', {},
                                Toggle({
                                    get label() { return locale.t(`groups.right.${ right() }`); },
                                    get checked() { return rights().includes(right()); },
                                    onChange: (on) => flip(right(), on)
                                })
                            )
                        })
                    ),
                    Show({
                        get when() { return toAdmin(); },
                        fallback: () => Button({
                            variant: 'primary',
                            block: true,
                            get disabled() { return !rightsMoved(); },
                            onClick: () => done(
                                admin.setRole(handle(), 'admin', rights()),
                                locale.t('groups.rightsSaved', { name: name() })
                            ),
                            children: () => locale.t('groups.saveRights')
                        }),
                        children: () => Button({
                            variant: 'primary',
                            block: true,
                            leading: 'crest-crown',
                            onClick: () => done(
                                admin.setRole(handle(), 'admin', rights()),
                                locale.t('groups.madeAdmin', { name: name() })
                            ),
                            children: () => locale.t('groups.makeAdmin')
                        })
                    })
                )
            }),
            Show({
                get when() { return muting(); },
                children: () => h('section', { class: 'flex flex-col gap-2', 'aria-labelledby': 'group-mute' },
                    h('h3', { id: 'group-mute', class: 'text-ui-md font-semibold text-text' },
                        () => locale.t('groups.muteFor')
                    ),
                    h('div', { class: 'grid grid-cols-2 gap-2' },
                        For({
                            get each() { return [...MUTE_HOURS]; },
                            key: (hours) => String(hours),
                            children: (hours) => h('div', { class: 'contents' },
                                Button({
                                    variant: 'outline',
                                    onClick: () => done(
                                        admin.mute(handle(), hours()),
                                        locale.t('groups.mutedToast', { name: name() })
                                    ),
                                    children: () => locale.t(`groups.mute.${ hours() }`)
                                })
                            )
                        }),
                        Button({
                            variant: 'outline',
                            onClick: () => done(admin.mute(handle()), locale.t('groups.mutedToast', { name: name() })),
                            children: () => locale.t('groups.mute.ever')
                        })
                    ),
                    Show({
                        get when() { return muted(); },
                        children: () => Button({
                            variant: 'ghost',
                            block: true,
                            onClick: () => done(
                                admin.unmute(handle()),
                                locale.t('groups.unmutedToast', { name: name() })
                            ),
                            children: () => locale.t('groups.unmute')
                        })
                    })
                )
            }),
            h('div', { class: 'flex flex-col gap-2 border-t border-line pt-4 empty:hidden' },
                Show({
                    get when() { return removing(); },
                    children: () => Button({
                        variant: 'destructive-ghost',
                        block: true,
                        leading: 'sign-out',
                        onClick: () => void remove(),
                        children: () => locale.t('groups.remove')
                    })
                }),
                Show({
                    get when() { return banning(); },
                    children: () => Button({
                        variant: 'destructive-ghost',
                        block: true,
                        leading: 'block',
                        onClick: () => void ban(),
                        children: () => locale.t('groups.ban')
                    })
                }),
                Show({
                    get when() { return handing(); },
                    children: () => Button({
                        variant: 'destructive-ghost',
                        block: true,
                        leading: 'crest-crown',
                        onClick: () => void handOn(),
                        children: () => locale.t('groups.makeOwner')
                    })
                })
            )
        );
    });
}
