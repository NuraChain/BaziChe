import { Link, createMemo, h, Show, componentScope } from 'azerothjs';

import type { AdminPeople } from '../../../../../backend/src/contract.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { ROLE_WORDS } from '../lib/staff-words.ts';
import { shortAddress } from '../../wallet/lib/wallet.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import When from '../../../shared/ui/when.component.ts';

export type AdminPersonRow = AdminPeople['rows'][number];

export const PEOPLE_COLUMNS = '@2xl:grid-cols-[minmax(0,2fr)_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1.5fr)_1rem]';

export default function PersonRow(props: { person: AdminPersonRow })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const role = createMemo(() => props.person.staff ?? null);
        const ranked = createMemo(() => role() !== null);
        const roleWord = createMemo(() =>
        {
            const roleNow = role();
            return roleNow === null ? '' : locale.t(ROLE_WORDS[roleNow]);
        });
        const suspended = createMemo(() => props.person.suspended);
        const minor = createMemo(() => props.person.minor);
        const systemPlayer = createMemo(() => props.person.system === true);
        const reported = createMemo(() => props.person.reports > 0);
        const reports = createMemo(() => locale.plural('admin.people.reports', props.person.reports));
        const joined = createMemo(() => locale.t('admin.people.joined', { when: locale.relative(Date.parse(props.person.createdAt), { style: 'short' }) }));
        const since = createMemo(() => locale.relative(Date.parse(props.person.createdAt)));
        const wallet = createMemo(() => props.person.address === undefined ? '' : shortAddress(props.person.address));
        const walleted = createMemo(() => wallet() !== '');

        return Link({
            to: () => `/admin/people/${ encodeURIComponent(props.person.handle) }`,
            get class()
            {
                return `flex min-h-16 items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-raised @2xl:grid @2xl:gap-4 ${ PEOPLE_COLUMNS }`;
            },
            get 'data-person'() { return props.person.handle; },
            children: () => [
                h('span', { class: 'flex min-w-0 flex-1 items-center gap-3' },
                    Avatar({ get person() { return props.person; }, size: 'md' }),
                    h('span', { class: 'flex min-w-0 flex-col' },
                        h('span',
                            { class: 'truncate text-ui-sm font-semibold text-text', dir: 'auto', 'data-name': true },
                            () => props.person.displayName
                        ),
                        h('span', { class: 'facts text-ui-xs text-muted' },
                            h('span', { class: 'flex min-w-0' },
                                h('span', { class: 'truncate', dir: 'ltr' }, '@', () => props.person.handle)
                            ),
                            h('span', { class: 'text-faint @2xl:hidden', 'data-joined': true }, () => joined())
                        )
                    )
                ),
                h('span', { class: 'hidden min-w-0 truncate text-ui-xs @2xl:block', 'data-wallet': true },
                    h('span', { class: 'tally text-muted', dir: 'ltr', hidden: () => !walleted() }, () => wallet()),
                    h('span', { class: 'text-faint', hidden: () => walleted() }, () => locale.t('admin.people.guest'))
                ),
                h('span', { class: 'hidden text-ui-xs text-muted @2xl:block', 'data-since': true },
                    When({ get at() { return props.person.createdAt; }, get said() { return since(); } })
                ),
                h('span',
                    {
                        class: 'flex max-w-[45%] flex-wrap items-center justify-end gap-1.5 @2xl:max-w-none @2xl:justify-start',
                        'data-marks': true
                    },
                    Show({
                        get when() { return systemPlayer(); },
                        children: () => Badge({ get text() { return locale.t('admin.people.system'); }, tone: 'epic' })
                    }),
                    Show({
                        get when() { return ranked(); },
                        children: () => Badge({ get text() { return roleWord(); }, tone: 'accent' })
                    }),
                    Show({
                        get when() { return suspended(); },
                        children: () => Badge({ get text() { return locale.t('admin.people.suspended'); }, tone: 'danger' })
                    }),
                    Show({
                        get when() { return minor(); },
                        children: () => Badge({ get text() { return locale.t('admin.people.minor'); }, tone: 'gold' })
                    }),
                    Show({
                        get when() { return reported(); },
                        children: () => Badge({ get text() { return reports(); }, tone: 'neutral' })
                    })
                ),
                Icon({ name: 'chevron-right', get size() { return 16; }, class: 'icon-flip shrink-0 text-faint' })
            ]
        });
    });
}
