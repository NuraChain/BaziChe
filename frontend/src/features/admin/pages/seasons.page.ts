import { Link, createResource, useHead, createSignal, createMemo, h, Show, For, componentScope } from 'azerothjs';

import { SEASON_NAME_MOST } from '../../../../../backend/src/contract.ts';
import type { SeasonView } from '../../../../../backend/src/contract.ts';
import { client } from '../../../shared/api/api.ts';
import AdminEmpty from '../components/admin-empty.component.ts';
import AdminHead from '../components/admin-head.component.ts';
import When from '../../../shared/ui/when.component.ts';
import ConfirmSheet from '../../../shared/ui/confirm-sheet.component.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import Field from '../../../shared/ui/field.component.ts';
import Input from '../../../shared/ui/input.component.ts';
import Panel from '../../../shared/ui/panel.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import TextArea from '../../../shared/ui/text-area.component.ts';
import { ROW_LINK } from '../../../shared/ui/variants.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { focusFirstInvalid } from '../../../shared/lib/form.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { whyStaffRefused } from '../lib/staff-words.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';

const REASON_MIN = 3;

const DAY_MS = 86_400_000;

/**
 * Seasons: forty-five days each, started here by hand.
 *
 * Starting one cannot be taken back - every rating moves halfway home in the same moment - so the
 * button asks first and says so, and it is not offered at all while a season runs. Between seasons
 * nothing runs, which is the state this page is most often in, and it says that plainly too.
 */
export default function SeasonsPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const overlay = useOverlay();

        useHead({ title: () => locale.t('admin.section.seasons') });

        const read = createResource(() => client.admin.seasons(), { name: 'admin.seasons' });
        const [name, setName] = createSignal('');
        const [why, setWhy] = createSignal('');
        const [whyTold, setWhyTold] = createSignal(null as string | null);
        const [starting, setStarting] = createSignal(false);
        let form: HTMLElement | null = null;
        const held = createMemo(() => read.data() ?? null);
        const trouble = createMemo(() => read.error());
        const waiting = createMemo(() => held() === null && trouble() === null);
        const failed = createMemo(() => held() === null && trouble() !== null);
        const known = createMemo(() => held() !== null);
        const days = createMemo(() => held()?.days ?? 45);
        const current = createMemo(() => held()?.current ?? null);
        const running = createMemo(() => current() !== null);
        const idle = createMemo(() => known() && current() === null);
        const past = createMemo(() => (held()?.seasons ?? []).filter((one) => one.number !== current()?.number));
        const hasPast = createMemo(() => past().length > 0);
        const nextNumber = createMemo(() => (held()?.seasons[0]?.number ?? 0) + 1);
        const left = createMemo(() =>
        {
            const currentNow = current();
            return currentNow === null
                ? 0
                : Math.max(0, Math.ceil((Date.parse(currentNow.endsAt) - runtime().clock.now()) / DAY_MS));
        });
        const gone = createMemo(() =>
        {
            const daysNow = days();
            return current() === null ? 0 : Math.min(100, Math.round(((daysNow - left()) / daysNow) * 100));
        });
        const titleOf = (season: SeasonView) => season.name === ''
            ? locale.t('admin.seasons.numbered', { number: locale.n(season.number) })
            : locale.t('admin.seasons.named', { number: locale.n(season.number), name: season.name });

        const start = async () =>
        {
            const reason = why().trim();

            setWhyTold.set(reason.length < REASON_MIN ? locale.t('admin.staff.reasonShort') : null);

            if (whyTold() !== null)
            {
                focusFirstInvalid(form);
                return;
            }

            const yes = await overlay.open(
                ConfirmSheet,
                {
                    title: locale.t('admin.seasons.ask', { number: locale.n(nextNumber()) }),
                    lead: locale.t('admin.seasons.askLead', { days: locale.n(days()) }),
                    confirm: locale.t('admin.seasons.confirm')
                },
                { label: locale.t('admin.section.seasons') }
            ).closed;

            if (yes !== true)
            {
                return;
            }

            setStarting.set(true);

            const sent = client.admin.startSeason({ input: { name: name().trim(), reason } }).then(() => read.refetch());

            if (await attempt(sent, locale.t('admin.seasons.done'), whyStaffRefused))
            {
                setName.set('');
                setWhy.set('');
            }
            else
            {
                void read.refetch();
            }

            setStarting.set(false);
        };

        return h('div', { class: 'flex flex-col gap-6 @container' },
            AdminHead({
                get title() { return locale.t('admin.section.seasons'); },
                get lead() { return locale.t('admin.seasons.lead', { days: locale.n(days()) }); },
                get how() { return locale.t('admin.seasons.how'); }
            }),
            Show({ get when() { return waiting(); }, children: () => Skeleton({ get lines() { return 3; } }) }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({
                    get error() { return trouble(); },
                    get title() { return locale.t('admin.seasons.failed'); },
                    onRetry: () => void read.refetch()
                })
            }),
            h('div', { class: 'grid items-start gap-6 @4xl:grid-cols-2', 'data-split': true },
                h('div', { class: 'flex min-w-0 flex-col gap-4' },
                    Show({
                        get when() { return current(); },
                        children: (season) => Panel({
                            pad: 'md',
                            stack: 'md',
                            labelledBy: 'admin-season-now',
                            children: () => [
                                h('div', { class: 'flex flex-wrap items-center justify-between gap-2' },
                                    h('h2',
                                        {
                                            id: 'admin-season-now',
                                            class: 'text-ui-md font-semibold text-text',
                                            dir: 'auto'
                                        },
                                        () => titleOf(season())
                                    ),
                                    Badge({
                                        dot: true,
                                        get text() { return locale.t('admin.seasons.live'); },
                                        tone: 'live'
                                    })
                                ),
                                h('div', { class: 'flex flex-col gap-1.5', 'data-progress': true },
                                    h('div',
                                        {
                                            class: 'h-2 overflow-hidden rounded-full bg-raised',
                                            role: 'progressbar',
                                            'aria-valuemin': () => 0,
                                            'aria-valuemax': () => 100,
                                            'aria-valuenow': () => gone(),
                                            'aria-label': () => locale.t('admin.seasons.progress')
                                        },
                                        h('div',
                                            {
                                                class: 'h-full rounded-full bg-accent',
                                                style: () => `width: ${ gone() }%`
                                            }
                                        )
                                    ),
                                    h('p', { class: 'text-ui-sm text-muted' },
                                        () => locale.plural('admin.seasons.left', left())
                                    )
                                ),
                                h('p', { class: 'facts text-ui-xs text-faint', 'data-facts': true },
                                    h('span', {},
                                        h('span', {}, () => locale.t('admin.seasons.started')),
                                        ' ',
                                        When({ get at() { return season().startedAt; } })
                                    ),
                                    h('span', {},
                                        h('span', {}, () => locale.t('admin.seasons.ends')),
                                        ' ',
                                        When({ get at() { return season().endsAt; } })
                                    ),
                                    h('span', {}, () => locale.plural('admin.seasons.reset', season().ratingsReset)),
                                    h('span', { hidden: () => season().by === undefined },
                                        h('span', {}, () => locale.t('admin.seasons.by')),
                                        ' ',
                                        h('bdi', { class: 'font-semibold text-muted', dir: 'ltr' },
                                            () => season().by ?? ''
                                        )
                                    )
                                )
                            ]
                        })
                    }),
                    Show({
                        get when() { return idle(); },
                        children: () => AdminEmpty({
                            icon: 'trophy',
                            get title() { return locale.t('admin.seasons.none'); },
                            get lead() { return locale.t('admin.seasons.noneLead'); }
                        })
                    }),
                    Show({
                        get when() { return hasPast(); },
                        children: () => Panel({
                            pad: 'none',
                            labelledBy: 'admin-season-past',
                            children: () => [
                                h('h2',
                                    { id: 'admin-season-past', class: 'px-4 pt-4 text-ui-md font-semibold text-text' },
                                    () => locale.t('admin.seasons.past')
                                ),
                                h('ul', { class: 'flex flex-col divide-y divide-line', 'data-past': true },
                                    For({
                                        get each() { return past(); },
                                        key: (one) => String(one.number),
                                        children: (one) => h('li', { class: 'flex flex-col gap-0.5 px-4 py-3' },
                                            h('span', { class: 'text-ui-sm font-semibold text-text', dir: 'auto' },
                                                () => titleOf(one())
                                            ),
                                            h('span', { class: 'facts text-ui-xs text-faint' },
                                                When({ get at() { return one().startedAt; } }),
                                                h('span', {},
                                                    () => locale.t('admin.seasons.until'),
                                                    ' ',
                                                    When({ get at() { return one().endsAt; } })
                                                ),
                                                h('span', {},
                                                    () => locale.plural('admin.seasons.reset', one().ratingsReset)
                                                )
                                            )
                                        )
                                    })
                                )
                            ]
                        })
                    }),
                    h('p', { class: 'flex flex-wrap items-center gap-x-2 gap-y-1 text-ui-sm text-muted' },
                        h('span', {}, () => locale.t('admin.seasons.history')),
                        Link({
                            to: '/admin/log?kind=season',
                            get class() { return ROW_LINK; },
                            'data-history': true,
                            children: () => locale.t('admin.seasons.historyLink')
                        })
                    )
                ),
                Show({
                    get when() { return known(); },
                    children: () => h('div',
                        {
                            class: '@4xl:sticky @4xl:top-8',
                            'data-form': true,
                            ref: (element: HTMLDivElement) => form = element
                        },
                        Panel({
                            pad: 'md',
                            stack: 'md',
                            labelledBy: 'admin-season-new',
                            children: () => [
                                h('div', { class: 'flex flex-col gap-1' },
                                    h('h2', { id: 'admin-season-new', class: 'text-ui-md font-semibold text-text' },
                                        () => locale.t('admin.seasons.form', { number: locale.n(nextNumber()) })
                                    ),
                                    h('p', { class: 'text-ui-sm text-muted' },
                                        () => running()
                                            ? locale.t('admin.seasons.formRunning')
                                            : locale.t('admin.seasons.formLead', { days: locale.n(days()) })
                                    )
                                ),
                                Field({
                                    id: 'admin-season-name',
                                    get label() { return locale.t('admin.seasons.name'); },
                                    get hint() { return locale.t('admin.seasons.nameHint'); },
                                    optional: true,
                                    children: () => Input({
                                        id: 'admin-season-name',
                                        get value() { return name(); },
                                        get maxlength() { return SEASON_NAME_MOST; },
                                        get disabled() { return running(); },
                                        onInput: (value) => setName.set(value)
                                    })
                                }),
                                Field({
                                    id: 'admin-season-why',
                                    get label() { return locale.t('admin.staff.reason'); },
                                    get hint() { return locale.t('admin.staff.reasonHint'); },
                                    get error() { return whyTold(); },
                                    children: () => TextArea({
                                        id: 'admin-season-why',
                                        get value() { return why(); },
                                        get maxlength() { return 500; },
                                        get disabled() { return running(); },
                                        get invalid() { return whyTold() !== null; },
                                        get describedBy()
                                        {
                                            return whyTold() !== null
                                                ? 'admin-season-why-error'
                                                : 'admin-season-why-hint';
                                        },
                                        onInput: (value) =>
                                        {
                                            setWhy.set(value);
                                            setWhyTold.set(null);
                                        }
                                    })
                                }),
                                Button({
                                    variant: 'primary',
                                    leading: 'trophy',
                                    class: 'self-start',
                                    get disabled() { return running(); },
                                    get loading() { return starting(); },
                                    onClick: () => void start(),
                                    children: () => locale.t('admin.seasons.start')
                                })
                            ]
                        })
                    )
                })
            )
        );
    });
}
