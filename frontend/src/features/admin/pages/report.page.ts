import { createResource, Link, untrack, useHead, useParams, createMemo, h, Show, For, componentScope } from 'azerothjs';

import { adminOutranks as outranks, type ReportOutcome } from '../../../../../backend/src/contract.ts';
import type { AdminReport } from '../../../../../backend/src/contract.ts';
import { ApiError, client } from '../../../shared/api/api.ts';
import LogEntry from '../components/log-entry.component.ts';
import ReportClose from '../components/report-close.component.ts';
import ReportFile from '../components/report-file.component.ts';
import ReportPerson from '../components/report-person.component.ts';
import ReportVoice from '../components/report-voice.component.ts';
import Said from '../components/said.component.ts';
import When from '../../../shared/ui/when.ts';
import Badge from '../../../shared/ui/badge.ts';
import EmptyState from '../../../shared/ui/empty-state.ts';
import ErrorState from '../../../shared/ui/error-state.ts';
import Panel from '../../../shared/ui/panel.ts';
import Skeleton from '../../../shared/ui/skeleton.ts';
import type { GameId } from '../../../shared/data/games.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { decodeDisclosed, decodeFile, decodeVoice } from '../../chat/lib/body.ts';
import { createGuesses, type Guess } from '../../../shared/lib/guess.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { CATEGORY_WORDS, handleParts, ROLE_IN, STATUS_WORDS, whyStaffRefused } from '../lib/staff-words.ts';
import { REPORT_TONES } from '../lib/report-status.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useCatalogue } from '../../games/stores/catalogue.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useReports } from '../stores/reports.store.ts';
import { useSession } from '../../account/stores/session.store.ts';

const RESULT_WORDS: Readonly<Record<string, MessageKey>> = {
    won: 'history.result.won',
    drawn: 'history.result.drawn',
    lost: 'history.result.lost',
    abandoned: 'history.result.abandoned',
    void: 'history.result.void'
};

const CLOSED: Readonly<Record<ReportOutcome, MessageKey>> = {
    reviewed: 'admin.report.done.reviewed',
    actioned: 'admin.report.done.actioned'
};

export default function ReportPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const session = useSession();
        const catalogue = useCatalogue();
        const desk = useReports();
        const params = useParams();

        /** Read once: a page that is being left still sees the address it is going to. */
        const opened = untrack(() => params().id ?? '');

        const view = createResource(
            () => (opened === '' ? null : opened),
            async (id) =>
            {
                try
                {
                    return await client.admin.report({ params: { id } });
                }
                catch (error)
                {
                    if (error instanceof ApiError && error.status === 404)
                    {
                        return null;
                    }

                    throw error;
                }
            },
            { name: 'admin.report' }
        );

        const guesses = createGuesses<AdminReport>();
        const held = createMemo(() => view.data());
        const trouble = createMemo(() => view.error());
        const missing = createMemo(() => held() === null);
        const waiting = createMemo(() => held() === undefined && trouble() === null);
        const failed = createMemo(() => held() === undefined && trouble() !== null);
        const report = createMemo(() =>
        {
            const heldNow = held();
            return heldNow === undefined || heldNow === null ? null : guesses.over(heldNow);
        });
        const me = createMemo(() => session.account());
        const id = createMemo(() => report()?.id ?? opened);
        const category = createMemo(() =>
        {
            const reportNow = report();
            return reportNow === null ? '' : locale.t(CATEGORY_WORDS[reportNow.category] ?? 'report.category.other');
        });
        useHead({ title: () => { const categoryNow = category(); return categoryNow === '' ? locale.t('admin.section.reports') : categoryNow; } });
        const sentence = createMemo(() => { const reportNow = report(); return reportNow === null
            ? []
            : handleParts(locale.t('admin.reports.row', { by: '{by}', about: '{about}' }), { by: reportNow.by.handle, about: reportNow.about.handle }); });
        const marked = createMemo(() => report()?.status ?? 'received');
        const status = createMemo(() => locale.t(STATUS_WORDS[marked()]));
        const tone = createMemo(() => REPORT_TONES[marked()]);
        const filedAt = createMemo(() => report()?.at ?? '');
        const filed = createMemo(() =>
        {
            const reportNow = report();
            return reportNow === null
                ? ''
                : locale.t('admin.report.filed', { when: locale.relative(Date.parse(reportNow.at)) });
        });
        const decoded = createMemo(() =>
        {
            const reportNow = report();
            return reportNow?.message === undefined ? null : decodeDisclosed(reportNow.message);
        });
        const readable = createMemo(() => decoded() !== null);
        const spoken = createMemo(() =>
        {
            const reportNow = report();
            return reportNow?.message === undefined || decoded() !== null ? null : decodeVoice(reportNow.message);
        });
        const voiced = createMemo(() => spoken() !== null);
        const spokenForwarded = createMemo(() => spoken()?.fwd === true);
        /** A photo, a video or a file the report disclosed, drawn from the file the report keeps rather than by its name. */
        const sent = createMemo(() =>
        {
            const reportNow = report();
            return reportNow?.message === undefined ? null : decodeFile(reportNow.message);
        });
        const withFile = createMemo(() => sent() !== null);
        const fileLead = createMemo(() => { const sentNow = sent(); return sentNow === null
            ? ''
            : locale.t(sentNow.file.as === 'photo' ? 'admin.report.photoLead' : (sentNow.file.as === 'video' ? 'admin.report.videoLead' : 'admin.report.fileLead')); });
        const sentCaption = createMemo(() => sent()?.caption ?? '');
        const captioned = createMemo(() => sentCaption().trim() !== '');
        const albumSaid = createMemo(() =>
        {
            const sentNow = sent();
            return sentNow?.album === undefined
                ? ''
                : locale.t('admin.report.inAlbum', { at: sentNow.album.at + 1, of: sentNow.album.of });
        });
        const inAlbum = createMemo(() => albumSaid() !== '');
        const sentForwarded = createMemo(() => sent()?.fwd === true);
        const unreadable = createMemo(() => report()?.message !== undefined && decoded() === null && spoken() === null);
        const words = createMemo(() => decoded()?.text ?? '');
        const forwarded = createMemo(() => decoded()?.fwd === true);
        const edited = createMemo(() => decoded()?.edited === true);
        const unsaid = createMemo(() => locale.t(unreadable() ? 'admin.report.messageUnread' : 'admin.report.messageNone'));
        const together = createMemo(() => (report()?.together ?? []).map((one) => { const reportNow = report(); return ({
            id: one.id,
            name: locale.t(catalogue.byId(one.game as GameId).nameKey),
            live: one.live,
            at: one.at,
            by: reportNow?.by.handle ?? '',
            byResult: one.by === undefined ? '' : locale.t(RESULT_WORDS[one.by] ?? 'history.result.void'),
            about: reportNow?.about.handle ?? '',
            aboutResult: one.about === undefined ? '' : locale.t(RESULT_WORDS[one.about] ?? 'history.result.void')
        }); }));
        const played = createMemo(() => together().length > 0);
        const history = createMemo(() => report()?.history ?? []);
        const acted = createMemo(() => history().length > 0);
        const mayClose = createMemo(() =>
        {
            const reportNow = report();
            const meNow = me();
            return reportNow !== null && meNow !== null && reportNow.about.handle !== meNow.handle && outranks(meNow.staff ?? null, reportNow.about.staff ?? null);
        });
        const whyNot = createMemo(() => { const reportNow = report(); const meNow = me(); return reportNow === null || meNow === null
            ? ''
            : reportNow.about.handle === meNow.handle
                ? locale.t('admin.report.yours')
                : reportNow.about.staff === 'owner'
                    ? locale.t('admin.report.aboutOwner')
                    : locale.t('admin.report.above', { role: reportNow.about.staff === undefined ? '' : locale.t(ROLE_IN[reportNow.about.staff]) }); });
        const reread = async () =>
        {
            await view.refetch();

            if (view.error() !== null)
            {
                throw view.error();
            }

            guesses.landed();
        };

        const closedAs = (outcome: ReportOutcome, reason: string, at: number): Guess<AdminReport> => (from) => { const meNow = me(); return ({
            ...from,
            status: outcome,
            history: [
                {
                    id: `report-${ at }`,
                    at: new Date(at).toISOString(),
                    staff: meNow?.handle ?? '',
                    staffRole: meNow?.staff ?? 'moderator',
                    kind: 'report',
                    person: from.about.handle,
                    reason,
                    details: { report: from.id, outcome, reporter: from.by.handle }
                },
                ...from.history
            ]
        }); };

        const closeNow = async (outcome: ReportOutcome, reason: string) =>
        {
            const asked = id();
            const was = marked();
            const sent = guesses.during(closedAs(outcome, reason, runtime().clock.now()), () => client.admin.review({ params: { id: asked }, input: { outcome, reason } }), reread);

            if (was === 'received')
            {
                desk.shift(-1);
            }

            const done = await attempt(sent, locale.t(CLOSED[outcome]), whyStaffRefused);

            void desk.read();

            return done;
        };

        return h('div', { class: 'flex flex-col gap-6 @container' },
            Link({
                to: '/admin/reports',
                class: 'inline-flex min-h-11 items-center gap-1.5 self-start text-ui-sm font-semibold text-accent hover:underline',
                children: () => [
                    Icon({ name: 'back', get size() { return 16; }, class: 'icon-flip' }),
                    h('span', {}, () => locale.t('admin.report.back'))
                ]
            }),
            Show({
                get when() { return waiting(); },
                children: () => Skeleton({ get lines() { return 6; }, avatar: true })
            }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({
                    get error() { return trouble(); },
                    get title() { return locale.t('admin.report.failed'); },
                    onRetry: () => void view.refetch()
                })
            }),
            Show({
                get when() { return missing(); },
                children: () => EmptyState({
                    icon: 'flag',
                    get title() { return locale.t('admin.report.missing'); },
                    get lead() { return locale.t('admin.report.missingLead'); }
                })
            }),
            Show({
                get when() { return report(); },
                children: (shown) => h('div', { class: 'flex flex-col gap-6', 'data-report': () => id() },
                    h('header',
                        {
                            class: 'flex flex-col gap-2 rounded-panel border border-line bg-field p-4 @2xl:p-5',
                            'data-summary': true
                        },
                        h('p', { class: 'flex flex-wrap items-center gap-2 text-ui-xs text-faint' },
                            h('span', { class: 'flex', 'data-status': () => marked() },
                                Badge({ dot: true, get text() { return status(); }, get tone() { return tone(); } })
                            ),
                            When({ get at() { return filedAt(); }, get said() { return filed(); } })
                        ),
                        h('h1', { class: 'title text-ui-2xl', 'data-category': true }, () => category()),
                        h('p', { class: 'text-ui-md text-text', 'data-said': true },
                            Said({ get parts() { return sentence(); } })
                        )
                    ),
                    h('div',
                        { class: 'grid items-start gap-6 @4xl:grid-cols-[minmax(0,1fr)_20rem]', 'data-layout': true },
                        h('div', { class: 'flex min-w-0 flex-col gap-4' },
                            h('div', { class: 'grid gap-3 @2xl:grid-cols-2' },
                                ReportPerson({
                                    get label() { return locale.t('admin.report.about'); },
                                    get person() { return shown().about; },
                                    side: 'about'
                                }),
                                ReportPerson({
                                    get label() { return locale.t('admin.report.by'); },
                                    get person() { return shown().by; },
                                    side: 'by'
                                })
                            ),
                            // What the reporter wrote in their own words, read before the line they showed.
                            Show({
                                get when() { return shown().details !== undefined; },
                                children: () => Panel({
                                    pad: 'md',
                                    stack: 'sm',
                                    labelledBy: 'report-details',
                                    children: () => [
                                        h('h2', { id: 'report-details', class: 'text-ui-md font-semibold text-text' },
                                            () => locale.t('admin.report.details')
                                        ),
                                        h('p',
                                            {
                                                dir: 'auto',
                                                class: 'whitespace-pre-wrap text-ui-sm text-text [overflow-wrap:anywhere]',
                                                'data-details': true
                                            },
                                            () => shown().details ?? ''
                                        )
                                    ]
                                })
                            }),
                            Panel({
                                pad: 'md',
                                stack: 'sm',
                                labelledBy: 'report-message',
                                children: () => [
                                    h('h2', { id: 'report-message', class: 'text-ui-md font-semibold text-text' },
                                        () => locale.t('admin.report.message')
                                    ),
                                    Show({
                                        get when() { return withFile(); },
                                        fallback: () => Show({
                                            get when() { return readable(); },
                                            fallback: () => Show({
                                                get when() { return voiced(); },
                                                fallback: () => h('p', { class: 'text-ui-sm text-muted', 'data-message': 'none' },
                                                    () => unsaid()
                                                ),
                                                children: () => h('div', { class: 'flex flex-col gap-2', 'data-message': 'voice' },
                                                    h('p', { class: 'text-ui-sm text-muted' },
                                                        () => locale.t('admin.report.voiceLead')
                                                    ),
                                                    ReportVoice({
                                                        get report() { return id(); },
                                                        get voice() { return spoken()!.voice; }
                                                    }),
                                                    h('span',
                                                        {
                                                            class: 'flex',
                                                            'data-forwarded': true,
                                                            hidden: () => !spokenForwarded()
                                                        },
                                                        Badge({
                                                            get text() { return locale.t('admin.report.forwarded'); },
                                                            tone: 'neutral'
                                                        })
                                                    )
                                                )
                                            }),
                                            children: () => [
                                                h('p', { class: 'text-ui-sm text-muted' },
                                                    () => locale.t('admin.report.messageLead')
                                                ),
                                                h('blockquote',
                                                    {
                                                        class: 'whitespace-pre-wrap break-words rounded-tile border-s-2 border-accent bg-sunk px-3 py-2 text-ui-md text-text',
                                                        dir: 'auto',
                                                        'data-message': true
                                                    },
                                                    () => words()
                                                ),
                                                h('span',
                                                    {
                                                        class: 'flex',
                                                        'data-forwarded': true,
                                                        hidden: () => !forwarded()
                                                    },
                                                    Badge({
                                                        get text() { return locale.t('admin.report.forwarded'); },
                                                        tone: 'neutral'
                                                    })
                                                ),
                                                h('span',
                                                    { class: 'flex', 'data-edited': true, hidden: () => !edited() },
                                                    Badge({
                                                        get text() { return locale.t('admin.report.edited'); },
                                                        tone: 'neutral'
                                                    })
                                                )
                                            ]
                                        }),
                                        children: () => h('div', { class: 'flex flex-col gap-2', 'data-message': 'file' },
                                            h('p', { class: 'text-ui-sm text-muted' }, () => fileLead()),
                                            ReportFile({
                                                get report() { return id(); },
                                                get file() { return sent()!.file; }
                                            }),
                                            Show({
                                                get when() { return captioned(); },
                                                children: () => h('blockquote',
                                                    {
                                                        class: 'whitespace-pre-wrap break-words rounded-tile border-s-2 border-accent bg-sunk px-3 py-2 text-ui-md text-text',
                                                        dir: 'auto',
                                                        'data-caption': true
                                                    },
                                                    () => sentCaption()
                                                )
                                            }),
                                            h('span',
                                                {
                                                    class: 'flex flex-wrap gap-1.5',
                                                    hidden: () => !inAlbum() && !sentForwarded()
                                                },
                                                h('span',
                                                    { class: 'flex', 'data-album': true, hidden: () => !inAlbum() },
                                                    Badge({ get text() { return albumSaid(); }, tone: 'neutral' })
                                                ),
                                                h('span',
                                                    {
                                                        class: 'flex',
                                                        'data-forwarded': true,
                                                        hidden: () => !sentForwarded()
                                                    },
                                                    Badge({
                                                        get text() { return locale.t('admin.report.forwarded'); },
                                                        tone: 'neutral'
                                                    })
                                                )
                                            )
                                        )
                                    })
                                ]
                            }),
                            Panel({
                                pad: 'md',
                                stack: 'sm',
                                labelledBy: 'report-together',
                                children: () => [
                                    h('h2', { id: 'report-together', class: 'text-ui-md font-semibold text-text' },
                                        () => locale.t('admin.report.together')
                                    ),
                                    Show({
                                        get when() { return played(); },
                                        fallback: () => h('p', { class: 'text-ui-sm text-muted', 'data-together': 'none' },
                                            () => locale.t('admin.report.togetherNone')
                                        ),
                                        children: () => h('ul', { class: 'divide-y divide-line', 'data-together': true },
                                            For({
                                                get each() { return together(); },
                                                key: (one) => one.id,
                                                children: (game) => h('li',
                                                    { class: 'flex flex-col gap-1 py-2', 'data-game': () => game().id },
                                                    h('p',
                                                        {
                                                            class: 'flex flex-wrap items-center justify-between gap-2 text-ui-sm'
                                                        },
                                                        h('span',
                                                            { class: 'font-semibold text-text', 'data-name': true },
                                                            () => game().name
                                                        ),
                                                        h('span',
                                                            {
                                                                class: 'flex',
                                                                'data-live': true,
                                                                hidden: () => !game().live
                                                            },
                                                            Badge({
                                                                dot: true,
                                                                get text() { return locale.t('admin.report.live'); },
                                                                tone: 'live'
                                                            })
                                                        )
                                                    ),
                                                    h('p', { class: 'facts text-ui-xs text-faint' },
                                                        h('span', { 'data-seat': 'by', hidden: () => game().live },
                                                            h('span', { dir: 'ltr' }, () => game().by),
                                                            ': ',
                                                            () => game().byResult
                                                        ),
                                                        h('span', { 'data-seat': 'about', hidden: () => game().live },
                                                            h('span', { dir: 'ltr' }, () => game().about),
                                                            ': ',
                                                            () => game().aboutResult
                                                        ),
                                                        When({ get at() { return game().at; } })
                                                    )
                                                )
                                            })
                                        )
                                    })
                                ]
                            }),
                            h('section', { class: 'flex flex-col gap-3', 'aria-labelledby': 'report-history' },
                                h('h2', { id: 'report-history', class: 'text-ui-lg font-semibold text-text' },
                                    () => locale.t('admin.report.history')
                                ),
                                Show({
                                    get when() { return acted(); },
                                    fallback: () => h('p', { class: 'text-ui-sm text-muted', 'data-history': 'none' },
                                        () => locale.t('admin.report.historyNone')
                                    ),
                                    children: () => h('ol',
                                        {
                                            class: 'divide-y divide-line overflow-hidden rounded-panel border border-line bg-field',
                                            'data-history': true
                                        },
                                        For({
                                            get each() { return history(); },
                                            key: (row) => row.id,
                                            children: (row) => h('li', { 'data-entry': () => row().id, 'data-kind': () => row().kind },
                                                LogEntry({ get row() { return row(); }, get report() { return id(); } })
                                            )
                                        })
                                    )
                                })
                            )
                        ),
                        h('aside',
                            {
                                class: 'flex flex-col gap-3 @4xl:sticky @4xl:top-8',
                                'data-closing': true,
                                'aria-label': () => locale.t('admin.report.close')
                            },
                            Show({
                                get when() { return mayClose(); },
                                fallback: () => h('p',
                                    {
                                        class: 'flex items-start gap-2 rounded-tile border border-line bg-field px-3 py-2.5 text-ui-sm text-muted'
                                    },
                                    Icon({
                                        name: 'shield',
                                        get size() { return 16; },
                                        class: 'mt-0.5 shrink-0 text-faint'
                                    }),
                                    h('span', { 'data-why-not': true }, () => whyNot())
                                ),
                                children: () => ReportClose({ get status() { return marked(); }, get onClose() { return closeNow; } })
                            })
                        )
                    )
                )
            })
        );
    });
}
