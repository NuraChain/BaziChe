import { createResource, useHead, createSignal, createMemo, h, Show, For, componentScope } from 'azerothjs';

import { GRANTED_ROLES, STAFF_ROLES, adminOutranks as outranks, type GrantedRole } from '../../../../../backend/src/contract.ts';
import type { StaffList } from '../../../../../backend/src/contract.ts';
import { client } from '../../../shared/api/api.ts';
import AdminEmpty from '../components/admin-empty.component.ts';
import StaffRow, { type StaffMember } from '../components/staff-row.component.ts';
import AdminHead from '../components/admin-head.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import Field from '../../../shared/ui/field.component.ts';
import Input from '../../../shared/ui/input.component.ts';
import Panel from '../../../shared/ui/panel.component.ts';
import Segmented from '../../../shared/ui/segmented.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import TextArea from '../../../shared/ui/text-area.component.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { focusFirstInvalid } from '../../../shared/lib/form.ts';
import { createGuesses, type Guess } from '../../../shared/lib/guess.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { foldHandle, ROLE_WORDS, whyStaffRefused } from '../lib/staff-words.ts';
import { isAddress, shortAddress } from '../../wallet/lib/wallet.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useDevice } from '../../../shared/stores/device.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useSession } from '../../account/stores/session.store.ts';

type Choice = GrantedRole | 'none';

const DONE: Record<Choice, MessageKey> = {
    moderator: 'admin.staff.done.moderator',
    admin: 'admin.staff.done.admin',
    'co-owner': 'admin.staff.done.co-owner',
    none: 'admin.staff.done.none'
};

const REASON_MIN = 3;

const same: Guess<StaffList> = (list) => list;

const placed = (members: readonly StaffMember[], member: StaffMember) =>
{
    const rest = members.filter((one) => one.handle !== member.handle);
    const at = rest.filter((one) => STAFF_ROLES.indexOf(one.role) >= STAFF_ROLES.indexOf(member.role)).length;

    return [...rest.slice(0, at), member, ...rest.slice(at)];
};

export default function StaffPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const session = useSession();
        const people = usePeople();
        const device = useDevice();

        useHead({ title: () => locale.t('admin.section.staff') });

        const team = createResource(() => true, () => client.admin.staff(), { name: 'admin.staff' });

        const guesses = createGuesses<StaffList>();
        const [handleText, setHandleText] = createSignal('');
        const [handleTold, setHandleTold] = createSignal(null as string | null);
        const [choice, setChoice] = createSignal('moderator' as Choice);
        const [reasonText, setReasonText] = createSignal('');
        const [reasonTold, setReasonTold] = createSignal(null as string | null);
        let form: HTMLElement | null = null;
        const me = createMemo(() => session.account());
        const role = createMemo(() => me()?.staff ?? null);
        const held = createMemo(() => team.data() ?? null);
        const trouble = createMemo(() => team.error());
        const waiting = createMemo(() => held() === null && trouble() === null);
        const failed = createMemo(() => held() === null && trouble() !== null);
        const shown = createMemo(() =>
        {
            const heldNow = held();
            return heldNow === null ? null : guesses.over(heldNow);
        });
        const listed = createMemo(() => shown() !== null);
        const owners = createMemo(() => shown()?.owners ?? []);
        const ownersNamed = createMemo(() => owners().length > 0);
        const ownersTitle = createMemo(() => locale.t(owners().length > 1 ? 'admin.staff.owners' : 'admin.role.owner'));
        const members = createMemo(() => shown()?.members ?? []);
        const lonely = createMemo(() => listed() && members().length === 0);
        const peopled = createMemo(() => members().length > 0);
        const choices = createMemo(() => [
            ...GRANTED_ROLES.filter((one) => outranks(role(), one)).map((one) => ({ id: one, label: locale.t(ROLE_WORDS[one]) })),
            { id: 'none', label: locale.t('admin.staff.roleNone') }
        ]);
        const guessed = (handle: string, to: Choice, at: string): Guess<StaffList> => (list) =>
        {
            const current = list.members.find((one) => one.handle === handle);

            if (to === 'none')
            {
                return current === undefined ? list : { ...list, members: list.members.filter((one) => one !== current) };
            }

            if (current?.role === to)
            {
                return list;
            }

            const known = people.byHandle(handle);
            const person = current ?? { handle, displayName: known?.displayName ?? handle, hue: known?.hue ?? 0 };

            return { ...list, members: placed(list.members, { ...person, role: to, grantedBy: me()?.handle ?? '', grantedAt: at }) };
        };

        const reread = async () =>
        {
            await team.refetch();

            if (team.error() !== null)
            {
                throw team.error();
            }

            guesses.landed();
        };

        const retry = () =>
        {
            void reread().catch(() => undefined);
        };

        const save = async () =>
        {
            const handle = foldHandle(handleText());
            const reason = reasonText().trim();
            const to = choice();

            setHandleTold.set(handle === '' ? locale.t('admin.staff.handleMissing') : null);
            setReasonTold.set(reason.length < REASON_MIN ? locale.t('admin.staff.reasonShort') : null);

            if (handleTold() !== null || reasonTold() !== null)
            {
                focusFirstInvalid(form);
                return;
            }

            const at = new Date(runtime().clock.now()).toISOString();
            const sent = guesses.during(isAddress(handle) ? same : guessed(handle, to, at), () => client.admin.setStaff({ input: { handle, role: to, reason } }), reread);

            if (await attempt(sent, locale.t(DONE[to], { handle: shortAddress(handle) }), whyStaffRefused))
            {
                setHandleText.set('');
                setReasonText.set('');
            }
        };

        const change = (member: StaffMember) =>
        {
            setHandleText.set(member.handle);
            setHandleTold.set(null);
            setChoice.set(member.role === 'admin' ? 'admin' : 'moderator');
            form?.scrollIntoView({ block: 'start', behavior: device.reducedMotion() ? 'auto' : 'smooth' });
            form?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
        };

        const typedHandle = (value: string) =>
        {
            setHandleText.set(value);
            setHandleTold.set(null);
        };

        const typedReason = (value: string) =>
        {
            setReasonText.set(value);
            setReasonTold.set(null);
        };

        return h('div', { class: 'flex flex-col gap-6 @container' },
            AdminHead({
                get title() { return locale.t('admin.section.staff'); },
                get lead() { return locale.t('admin.staff.lead'); }
            }),
            h('div', { class: 'grid items-start gap-6 @4xl:grid-cols-[minmax(0,1fr)_22rem]', 'data-split': true },
                h('div', { class: 'flex min-w-0 flex-col gap-6' },
                    Show({
                        get when() { return waiting(); },
                        children: () => Skeleton({ get lines() { return 4; }, avatar: true })
                    }),
                    Show({
                        get when() { return failed(); },
                        children: () => ErrorState({
                            get error() { return trouble(); },
                            get title() { return locale.t('admin.staff.failed'); },
                            get onRetry() { return retry; }
                        })
                    }),
                    Show({
                        get when() { return listed(); },
                        children: () => h('div', { class: 'flex flex-col gap-6' },
                            h('section', { class: 'flex flex-col gap-2', 'aria-labelledby': 'admin-owner' },
                                h('h2', { id: 'admin-owner', class: 'text-ui-lg font-semibold text-text' },
                                    () => ownersTitle()
                                ),
                                h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('admin.staff.owner')),
                                Show({
                                    get when() { return ownersNamed(); },
                                    children: () => h('ul',
                                        {
                                            class: 'divide-y divide-line rounded-panel border border-line bg-field',
                                            'data-owner': true
                                        },
                                        For({
                                            get each() { return owners(); },
                                            key: (one) => one.handle,
                                            children: (head) => h('li', {},
                                                StaffRow({
                                                    get member() { return head(); },
                                                    get changeable() { return false; },
                                                    get onChange() { return change; }
                                                })
                                            )
                                        })
                                    )
                                })
                            ),
                            h('section', { class: 'flex flex-col gap-2', 'aria-labelledby': 'admin-team' },
                                h('h2', { id: 'admin-team', class: 'text-ui-lg font-semibold text-text' },
                                    () => locale.t('admin.staff.team')
                                ),
                                Show({
                                    get when() { return peopled(); },
                                    children: () => h('ul',
                                        {
                                            class: 'divide-y divide-line rounded-panel border border-line bg-field',
                                            'data-team': true
                                        },
                                        For({
                                            get each() { return members(); },
                                            key: (one) => one.handle,
                                            children: (member) => h('li', {},
                                                StaffRow({
                                                    get member() { return member(); },
                                                    get changeable() { return outranks(role(), member().role); },
                                                    get onChange() { return change; }
                                                })
                                            )
                                        })
                                    )
                                }),
                                Show({
                                    get when() { return lonely(); },
                                    children: () => AdminEmpty({ icon: 'people', get title() { return locale.t('admin.staff.none'); } })
                                })
                            )
                        )
                    })
                ),
                h('section',
                    {
                        class: 'scroll-mt-28 @4xl:sticky @4xl:top-8',
                        'aria-labelledby': 'admin-staff-form',
                        ref: (element: HTMLElement) => form = element
                    },
                    Panel({
                        pad: 'md',
                        stack: 'md',
                        children: () => [
                            h('div', { class: 'flex flex-col gap-1' },
                                h('h2', { id: 'admin-staff-form', class: 'text-ui-lg font-semibold text-text' },
                                    () => locale.t('admin.staff.form')
                                ),
                                h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('admin.staff.formLead')),
                                Show({
                                    get when() { return role() === 'owner'; },
                                    children: () => h('p', { class: 'text-ui-sm text-muted' },
                                        () => locale.t('admin.staff.coOwnerLead')
                                    )
                                })
                            ),
                            Field({
                                id: 'admin-staff-handle',
                                get label() { return locale.t('admin.staff.handle'); },
                                get error() { return handleTold(); },
                                children: () => Input({
                                    id: 'admin-staff-handle',
                                    class: 'max-w-md',
                                    get value() { return handleText(); },
                                    autocomplete: 'off',
                                    enterkeyhint: 'next',
                                    get maxlength() { return 43; },
                                    get invalid() { return handleTold() !== null; },
                                    get describedBy()
                                    {
                                        return handleTold() !== null ? 'admin-staff-handle-error' : undefined;
                                    },
                                    get onInput() { return typedHandle; }
                                })
                            }),
                            h('div', { class: 'flex flex-col gap-1.5' },
                                h('span', { class: 'text-ui-sm font-semibold text-text', 'aria-hidden': 'true' },
                                    () => locale.t('admin.staff.role')
                                ),
                                Segmented({
                                    block: true,
                                    class: 'max-w-md',
                                    get items() { return choices(); },
                                    get value() { return choice(); },
                                    get label() { return locale.t('admin.staff.role'); },
                                    onChange: (id) => setChoice.set(id as Choice)
                                })
                            ),
                            Field({
                                id: 'admin-staff-reason',
                                get label() { return locale.t('admin.staff.reason'); },
                                get hint() { return locale.t('admin.staff.reasonHint'); },
                                get error() { return reasonTold(); },
                                children: () => TextArea({
                                    id: 'admin-staff-reason',
                                    class: 'max-w-xl',
                                    get value() { return reasonText(); },
                                    get maxlength() { return 500; },
                                    get invalid() { return reasonTold() !== null; },
                                    get describedBy()
                                    {
                                        return reasonTold() !== null
                                            ? 'admin-staff-reason-error'
                                            : 'admin-staff-reason-hint';
                                    },
                                    get onInput() { return typedReason; }
                                })
                            }),
                            Button({
                                variant: 'primary',
                                class: 'self-start',
                                onClick: () => void save(),
                                children: () => locale.t('admin.staff.save')
                            })
                        ]
                    })
                )
            )
        );
    });
}
