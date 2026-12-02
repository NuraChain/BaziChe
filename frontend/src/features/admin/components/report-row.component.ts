import { Link, createMemo, h, componentScope } from 'azerothjs';

import type { AdminReports } from '../../../../../backend/src/contract.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { CATEGORY_WORDS, handleParts, ROLE_WORDS, STATUS_WORDS } from '../lib/staff-words.ts';
import { REPORT_TONES } from '../lib/report-status.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import Said from './said.component.ts';
import When from '../../../shared/ui/when.component.ts';

export type AdminReportRow = AdminReports['rows'][number];

export const REPORT_COLUMNS = '@3xl:grid-cols-[2.5rem_minmax(0,2.2fr)_minmax(0,1.3fr)_minmax(0,1.1fr)_minmax(0,1fr)_1rem]';

export default function ReportRow(props: { report: AdminReportRow })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const parts = createMemo(() => handleParts(locale.t('admin.reports.row', { by: '{by}', about: '{about}' }), { by: props.report.by.handle, about: props.report.about.handle }));
        const category = createMemo(() => locale.t(CATEGORY_WORDS[props.report.category] ?? 'report.category.other'));
        const marked = createMemo(() => props.report.status);
        const status = createMemo(() => locale.t(STATUS_WORDS[props.report.status]));
        const tone = createMemo(() => REPORT_TONES[props.report.status]);
        const role = createMemo(() => props.report.about.staff ?? null);
        const ranked = createMemo(() => role() !== null);
        const roleWord = createMemo(() =>
        {
            const roleNow = role();
            return roleNow === null ? '' : locale.t(ROLE_WORDS[roleNow]);
        });
        const disclosed = createMemo(() => props.report.disclosed);

        return Link({
            to: () => `/admin/reports/${ encodeURIComponent(props.report.id) }`,
            get class()
            {
                return `flex min-h-16 items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-raised @3xl:grid @3xl:gap-x-4 ${ REPORT_COLUMNS }`;
            },
            get 'data-report'() { return props.report.id; },
            children: () => [
                h('span', { class: 'flex shrink-0 @3xl:col-start-1 @3xl:row-start-1' },
                    Avatar({ get person() { return props.report.about; }, size: 'md' })
                ),
                h('span', { class: 'flex min-w-0 flex-1 flex-col gap-1 @3xl:contents' },
                    h('span',
                        {
                            class: 'flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 @3xl:col-start-2 @3xl:row-start-1'
                        },
                        h('span', { class: 'text-ui-sm font-semibold text-text', 'data-said': true },
                            Said({ get parts() { return parts(); } })
                        ),
                        h('span', { class: 'flex', 'data-role': true, hidden: () => !ranked() },
                            Badge({ get text() { return roleWord(); }, tone: 'accent' })
                        )
                    ),
                    h('span', { class: 'flex flex-wrap items-center gap-1.5 @3xl:contents', 'data-marks': true },
                        h('span', { class: 'flex @3xl:col-start-5 @3xl:row-start-1', 'data-status': () => marked() },
                            Badge({ dot: true, get text() { return status(); }, get tone() { return tone(); } })
                        ),
                        h('span',
                            { class: 'text-ui-xs text-muted @3xl:col-start-3 @3xl:row-start-1', 'data-category': true },
                            () => category()
                        )
                    ),
                    h('span', { class: 'facts text-ui-xs text-faint @3xl:col-start-4 @3xl:row-start-1' },
                        When({ get at() { return props.report.at; } }),
                        h('span', { 'data-disclosed': true, hidden: () => !disclosed() },
                            () => locale.t('admin.reports.withMessage')
                        )
                    )
                ),
                Icon({
                    name: 'chevron-right',
                    get size() { return 16; },
                    class: 'icon-flip shrink-0 text-faint @3xl:col-start-6 @3xl:row-start-1'
                })
            ]
        });
    });
}
