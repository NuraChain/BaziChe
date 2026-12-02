import { createMemo, onMount, h, Show, For, componentScope } from 'azerothjs';

import { mayIn, type GroupAct } from '../../../../../backend/src/contract.ts';
import type { GroupReport, GroupSummary } from '../../../shared/api/api.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';
import { whyGroup } from '../lib/group-refusal.ts';
import { useAddress } from '../../../shared/lib/page-param.ts';
import { useGroupAdmin, type GroupReportList } from '../stores/group-admin.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import ConfirmSheet from '../../../shared/ui/confirm-sheet.component.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import FilterBar from '../../../shared/ui/filter-bar.component.ts';
import LoadMore from '../../../shared/ui/load-more.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import GroupMemberSheet from './group-member-sheet.component.ts';
import GroupReportRow from './group-report-row.component.ts';

const LISTS: readonly GroupReportList[] = ['open', 'closed', 'all'];

const isList = (value: string): value is GroupReportList => LISTS.some((one) => one === value);

/** What the group's sheet about a member lets the staff do to somebody reported. */
const GOVERNED: readonly GroupAct[] = ['mute', 'ban', 'remove'];

/**
 * What people reported in a group's chat, for whoever may work it (MS-D43), newest first and only about
 * somebody the reader outranks, never naming who reported it: those still waiting by default, the
 * closed ones or both by a choice kept in the address, older ones a page at a time. Each is closed at
 * the press, or its line taken out of the chat and the report closed with it, and a refusal brings it
 * back in the group's words; whoever it is about is muted, banned or removed from the group's own sheet.
 */
export default function GroupReports(props: { group: GroupSummary })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const admin = useGroupAdmin();
        const overlay = useOverlay();
        const toasts = useToasts();
        const address = useAddress();
        const asked = createMemo(() => address.text('list'));
        const list = createMemo(() =>
        {
            const askedNow = asked();
            return isList(askedNow) ? askedNow : 'open';
        });
        onMount(() => {
            admin.showReports(list());
            admin.want('reports');
        });
        const choose = (id: string) =>
        {
            const next = isList(id) ? id : 'open';

            address.write({ list: next === 'open' ? '' : next });
            admin.showReports(next);
        };
        const items = createMemo(() => LISTS.map((id) => ({ id, label: locale.t(`groups.reports.list.${ id }`) })));
        const copies = createMemo(() => admin.reports());
        const reading = createMemo(() => admin.reportsReading() === 'reading' && copies().length === 0);
        const failed = createMemo(() => admin.reportsReading() === 'failed' && copies().length === 0);
        const none = createMemo(() => admin.reportsReading() === 'read' && copies().length === 0);
        const emptyWords = createMemo(() =>
        {
            const listNow = list();
            return locale.t(
                listNow === 'open'
                    ? 'groups.reports.emptyOpen'
                    : listNow === 'closed' ? 'groups.reports.emptyClosed' : 'groups.reports.emptyAll'
            );
        });
        const older = createMemo(() => admin.reportsHasMore());
        const room = createMemo(() => props.group.conversationId ?? '');
        const standing = createMemo(() => ({ role: props.group.role ?? null, rights: props.group.rights ?? [], muted: props.group.muted !== undefined }));
        const manageable = createMemo(() => GOVERNED.some((act) => mayIn(standing(), props.group.switches, act)));
        const close = (one: GroupReport, outcome: 'dismissed' | 'actioned') =>
        {
            void attempt(admin.closeReport(one.id, outcome), locale.t(outcome === 'actioned' ? 'groups.reports.actionedToast' : 'groups.reports.dismissedToast'), whyGroup);
        };

        const take = async (one: GroupReport) =>
        {
            const name = one.person.displayName;
            const yes = await overlay.open(
                ConfirmSheet,
                { title: locale.t('chat.takeConfirm', { name }), lead: locale.t('chat.takeLead', { name }), confirm: locale.t('chat.delete'), destructive: true },
                { label: locale.t('chat.takeConfirm', { name }) }
            ).closed;

            if (yes === true)
            {
                void attempt(admin.takeReported(one, room()), locale.t('groups.reports.takenToast'), whyGroup);
            }
        };

        /** The group's sheet about whoever a report is about, read afresh: their place, their mute, what may be done to them. */
        const manage = async (one: GroupReport) =>
        {
            const name = one.person.displayName;
            let member: Awaited<ReturnType<typeof admin.memberNamed>>;

            try
            {
                member = await admin.memberNamed(one.person.handle);
            }
            catch (error)
            {
                toasts.show({ kind: 'warning', text: locale.t(whyFailed(error)), dedupe: 'group-report-member' });
                return;
            }

            if (member === null)
            {
                toasts.show({ kind: 'info', text: locale.t('groups.reports.notMember', { name }), dedupe: 'group-report-member' });
                return;
            }

            overlay.open(GroupMemberSheet, { member, group: props.group }, { label: locale.t('groups.manage', { name }) });
        };

        return h('section', { class: '@container flex flex-col gap-3', 'aria-label': () => locale.t('groups.tab.reports') },
            h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('groups.reports.lead')),
            FilterBar({
                get items() { return items(); },
                get value() { return list(); },
                get label() { return locale.t('groups.tab.reports'); },
                get onChange() { return choose; }
            }),
            Show({
                get when() { return reading(); },
                children: () => h('div', { class: 'flex flex-col gap-2', 'data-reading': true },
                    h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                    Skeleton({ class: 'h-24 w-full rounded-tile' })
                )
            }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({
                    compact: true,
                    get error() { return admin.reportsFailure(); },
                    get title() { return locale.t('state.errorTitle'); },
                    get lead() { return locale.t('state.errorLead'); },
                    onRetry: () => void admin.refresh()
                })
            }),
            Show({
                get when() { return none(); },
                children: () => EmptyState({ icon: 'report', get title() { return emptyWords(); }, class: 'py-8' })
            }),
            h('ul',
                {
                    class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-2 empty:hidden',
                    'aria-label': () => locale.t('groups.tab.reports')
                },
                For({
                    get each() { return copies(); },
                    key: (one) => one.id,
                    children: (one) => h('li', {},
                        GroupReportRow({
                            get report() { return one(); },
                            get takable() { return room() !== '' && one().line !== undefined; },
                            get manageable() { return manageable(); },
                            onClose: (outcome: 'dismissed' | 'actioned') => close(one(), outcome),
                            onTake: () => void take(one()),
                            onManage: () => void manage(one())
                        })
                    )
                })
            ),
            Show({
                get when() { return older(); },
                children: () => LoadMore({
                    get label() { return locale.t('groups.reports.more'); },
                    icon: 'history',
                    onMore: () => void admin.reportsMore()
                })
            })
        );
    });
}
