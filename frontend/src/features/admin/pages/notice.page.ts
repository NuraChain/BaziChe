import { Link, createResource, useHead, createSignal, createMemo, h, Show, For, componentScope } from 'azerothjs';

import { NOTICE_HOURS, NOTICE_MAX, type NoticeHours } from '../../../../../backend/src/contract.ts';
import type { AdminNotice } from '../../../../../backend/src/contract.ts';
import { client } from '../../../shared/api/api.ts';
import ReasonSheet from '../components/reason-sheet.component.ts';
import When from '../../../shared/ui/when.component.ts';
import ConfirmSheet from '../../../shared/ui/confirm-sheet.component.ts';
import AdminEmpty from '../components/admin-empty.component.ts';
import AdminHead from '../components/admin-head.component.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import Chip from '../../../shared/ui/chip.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import Field from '../../../shared/ui/field.component.ts';
import Panel from '../../../shared/ui/panel.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import TextArea from '../../../shared/ui/text-area.component.ts';
import { ROW_LINK } from '../../../shared/ui/variants.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { focusFirstInvalid } from '../../../shared/lib/form.ts';
import { createGuesses } from '../../../shared/lib/guess.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { whyStaffRefused } from '../lib/staff-words.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useSession } from '../../account/stores/session.store.ts';

const PENDING = 'pending';

const REASON_MIN = 3;

const HOUR_MS = 3_600_000;

const line = (typed: string) => typed.replace(/\s+/g, ' ').trim();

export default function NoticePage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const overlay = useOverlay();
        const session = useSession();

        useHead({ title: () => locale.t('admin.section.notice') });

        const read = createResource(() => client.admin.notice(), { name: 'admin.notice' });

        const guesses = createGuesses<AdminNotice>();
        const [en, setEn] = createSignal('');
        const [fa, setFa] = createSignal('');
        const [why, setWhy] = createSignal('');
        const [hours, setHours] = createSignal('6');
        const [enTold, setEnTold] = createSignal(null as string | null);
        const [faTold, setFaTold] = createSignal(null as string | null);
        const [whyTold, setWhyTold] = createSignal(null as string | null);
        let form: HTMLElement | null = null;
        const held = createMemo(() => read.data() ?? null);
        const trouble = createMemo(() => read.error());
        const waiting = createMemo(() => held() === null && trouble() === null);
        const failed = createMemo(() => held() === null && trouble() !== null);
        const known = createMemo(() => held() !== null);
        const standing = createMemo(() =>
        {
            const heldNow = held();
            return heldNow === null ? null : guesses.over(heldNow).notice ?? null;
        });
        const up = createMemo(() => standing() !== null);
        const empty = createMemo(() => known() && standing() === null);
        const settled = createMemo(() =>
        {
            const standingNow = standing();
            return standingNow !== null && standingNow.id !== PENDING;
        });
        const seen = createMemo(() =>
        {
            const standingNow = standing();
            return standingNow === null ? '' : locale.text(standingNow);
        });
        const english = createMemo(() => standing()?.en ?? '');
        const persian = createMemo(() => standing()?.fa ?? '');
        const until = createMemo(() => standing()?.until ?? '');
        const at = createMemo(() => standing()?.at ?? '');
        const by = createMemo(() => standing()?.by ?? '');
        const named = createMemo(() => by() !== '');
        const terms = createMemo(() => NOTICE_HOURS.map((one) => ({ id: String(one), label: locale.t(`admin.notice.hours.${ one }`) })));
        const sendWords = createMemo(() => up() ? locale.t('admin.notice.replace') : locale.t('admin.notice.send'));
        const reread = async () =>
        {
            await read.refetch();

            if (read.error() !== null)
            {
                throw read.error();
            }

            guesses.landed();
        };

        const typedEn = (value: string) =>
        {
            setEn.set(value);
            setEnTold.set(null);
        };

        const typedFa = (value: string) =>
        {
            setFa.set(value);
            setFaTold.set(null);
        };

        const typedWhy = (value: string) =>
        {
            setWhy.set(value);
            setWhyTold.set(null);
        };

        const put = async () =>
        {
            const english = line(en());
            const persian = line(fa());
            const reason = why().trim();
            const span = NOTICE_HOURS.find((one) => String(one) === hours()) ?? 6;

            setEnTold.set(english.length < 3 ? locale.t('admin.notice.lineShort') : null);
            setFaTold.set(persian.length < 3 ? locale.t('admin.notice.lineShort') : null);
            setWhyTold.set(reason.length < REASON_MIN ? locale.t('admin.staff.reasonShort') : null);

            if (enTold() !== null || faTold() !== null || whyTold() !== null)
            {
                focusFirstInvalid(form);
                return;
            }

            if (up())
            {
                const yes = await overlay.open(
                    ConfirmSheet,
                    {
                        title: locale.t('admin.notice.askReplace'),
                        lead: locale.t('admin.notice.askReplaceLead'),
                        confirm: locale.t('admin.notice.confirmReplace')
                    },
                    { label: locale.t('admin.section.notice') }
                ).closed;

                if (yes !== true)
                {
                    return;
                }
            }

            if (await send(english, persian, span, reason))
            {
                setEn.set('');
                setFa.set('');
                setWhy.set('');
                return;
            }

            void read.refetch();
        };

        const send = (english: string, persian: string, span: NoticeHours, reason: string) =>
        {
            const now = runtime().clock.now();
            const guessed: AdminNotice = {
                notice: {
                    id: PENDING,
                    en: english,
                    fa: persian,
                    until: new Date(now + (span * HOUR_MS)).toISOString(),
                    at: new Date(now).toISOString(),
                    ...(session.account() === null ? {} : { by: session.account()!.handle })
                }
            };
            const sent = guesses.during(() => guessed, () => client.admin.putNotice({ input: { en: english, fa: persian, hours: span, reason } }), reread);

            return attempt(sent, locale.t('admin.notice.done.up'));
        };

        const end = async () =>
        {
            const id = standing()?.id;

            if (id === undefined || id === PENDING)
            {
                return;
            }

            const reason = await overlay.open(
                ReasonSheet,
                {
                    title: locale.t('admin.notice.askEnd'),
                    lead: locale.t('admin.notice.askEndLead'),
                    confirm: locale.t('admin.notice.confirmEnd')
                },
                { label: locale.t('admin.section.notice') }
            ).closed;

            if (typeof reason !== 'string')
            {
                return;
            }

            const sent = guesses.during(() => ({}), () => client.admin.endNotice({ input: { id, reason } }), reread);

            if (!await attempt(sent, locale.t('admin.notice.done.down'), whyStaffRefused))
            {
                void read.refetch();
            }
        };

        return h('div', { class: 'flex flex-col gap-6 @container' },
            AdminHead({
                get title() { return locale.t('admin.section.notice'); },
                get lead() { return locale.t('admin.notice.lead'); },
                get how() { return locale.t('admin.notice.how'); }
            }),
            Show({ get when() { return waiting(); }, children: () => Skeleton({ get lines() { return 3; } }) }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({
                    get error() { return trouble(); },
                    get title() { return locale.t('admin.notice.failed'); },
                    onRetry: () => void read.refetch()
                })
            }),
            h('div', { class: 'grid items-start gap-6 @4xl:grid-cols-2', 'data-split': true },
                h('div', { class: 'flex min-w-0 flex-col gap-4' },
                    Show({
                        get when() { return up(); },
                        children: () => Panel({
                            pad: 'md',
                            stack: 'md',
                            labelledBy: 'admin-notice-now',
                            children: () => [
                                h('div', { class: 'flex flex-wrap items-center justify-between gap-2' },
                                    h('h2', { id: 'admin-notice-now', class: 'text-ui-md font-semibold text-text' },
                                        () => locale.t('admin.notice.now')
                                    ),
                                    Badge({
                                        dot: true,
                                        get text() { return locale.t('admin.notice.live'); },
                                        tone: 'live'
                                    })
                                ),
                                h('div',
                                    {
                                        class: 'flex items-start gap-2 rounded-tile bg-accent/15 px-3 py-2 text-ui-sm text-text',
                                        'data-preview': true
                                    },
                                    Icon({
                                        name: 'megaphone',
                                        get size() { return 16; },
                                        class: 'mt-0.5 shrink-0 text-accent'
                                    }),
                                    h('p', { class: 'min-w-0 flex-1 font-semibold' },
                                        h('span', { dir: 'auto' }, () => seen())
                                    )
                                ),
                                h('dl', { class: 'grid gap-3 @2xl:grid-cols-2' },
                                    h('div', { class: 'flex min-w-0 flex-col gap-1' },
                                        h('dt', { class: 'text-ui-xs font-semibold text-faint' },
                                            () => locale.t('admin.notice.english')
                                        ),
                                        h('dd',
                                            {
                                                class: 'text-ui-sm text-text',
                                                dir: 'ltr',
                                                lang: 'en',
                                                'data-english': true
                                            },
                                            () => english()
                                        )
                                    ),
                                    h('div', { class: 'flex min-w-0 flex-col gap-1' },
                                        h('dt', { class: 'text-ui-xs font-semibold text-faint' },
                                            () => locale.t('admin.notice.persian')
                                        ),
                                        h('dd',
                                            {
                                                class: 'text-ui-sm text-text',
                                                dir: 'rtl',
                                                lang: 'fa',
                                                'data-persian': true
                                            },
                                            () => persian()
                                        )
                                    )
                                ),
                                h('p', { class: 'facts text-ui-xs text-faint', 'data-facts': true },
                                    h('span', {},
                                        h('span', {}, () => locale.t('admin.notice.ends')),
                                        ' ',
                                        When({ get at() { return until(); } })
                                    ),
                                    h('span', { hidden: () => !named() },
                                        h('span', {}, () => locale.t('admin.notice.by')),
                                        ' ',
                                        h('bdi', { class: 'font-semibold text-muted', dir: 'ltr' }, () => by())
                                    ),
                                    When({ get at() { return at(); } })
                                ),
                                Show({
                                    get when() { return settled(); },
                                    children: () => Button({
                                        variant: 'secondary',
                                        class: 'self-start',
                                        onClick: () => void end(),
                                        children: () => locale.t('admin.notice.end')
                                    })
                                })
                            ]
                        })
                    }),
                    Show({
                        get when() { return empty(); },
                        children: () => AdminEmpty({
                            icon: 'megaphone',
                            get title() { return locale.t('admin.notice.none'); },
                            get lead() { return locale.t('admin.notice.noneLead'); }
                        })
                    }),
                    h('p', { class: 'flex flex-wrap items-center gap-x-2 gap-y-1 text-ui-sm text-muted' },
                        h('span', {}, () => locale.t('admin.notice.history')),
                        Link({
                            to: '/admin/log?kind=notice',
                            get class() { return ROW_LINK; },
                            'data-history': true,
                            children: () => locale.t('admin.notice.historyLink')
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
                            labelledBy: 'admin-notice-new',
                            children: () => [
                                h('div', { class: 'flex flex-col gap-1' },
                                    h('h2', { id: 'admin-notice-new', class: 'text-ui-md font-semibold text-text' },
                                        () => locale.t('admin.notice.form')
                                    ),
                                    h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('admin.notice.formLead'))
                                ),
                                Field({
                                    id: 'admin-notice-en',
                                    get label() { return locale.t('admin.notice.english'); },
                                    get hint() { return locale.t('admin.notice.lineHint'); },
                                    get error() { return enTold(); },
                                    children: () => TextArea({
                                        id: 'admin-notice-en',
                                        get value() { return en(); },
                                        get maxlength() { return NOTICE_MAX; },
                                        get invalid() { return enTold() !== null; },
                                        get describedBy()
                                        {
                                            return enTold() !== null ? 'admin-notice-en-error' : 'admin-notice-en-hint';
                                        },
                                        get onInput() { return typedEn; },
                                        onEnter: () => undefined
                                    })
                                }),
                                Field({
                                    id: 'admin-notice-fa',
                                    get label() { return locale.t('admin.notice.persian'); },
                                    get hint() { return locale.t('admin.notice.lineHint'); },
                                    get error() { return faTold(); },
                                    children: () => TextArea({
                                        id: 'admin-notice-fa',
                                        get value() { return fa(); },
                                        get maxlength() { return NOTICE_MAX; },
                                        get invalid() { return faTold() !== null; },
                                        get describedBy()
                                        {
                                            return faTold() !== null ? 'admin-notice-fa-error' : 'admin-notice-fa-hint';
                                        },
                                        get onInput() { return typedFa; },
                                        onEnter: () => undefined
                                    })
                                }),
                                h('fieldset', { class: 'flex flex-col gap-1.5', 'data-hours': true },
                                    h('legend', { class: 'mb-1.5 text-ui-sm font-semibold text-text' },
                                        () => locale.t('admin.notice.howLong')
                                    ),
                                    h('ul', { class: 'flex flex-wrap gap-2' },
                                        For({
                                            get each() { return terms(); },
                                            key: (term) => term.id,
                                            children: (term) => h('li', {},
                                                Chip({
                                                    get selected() { return hours() === term().id; },
                                                    onClick: () => setHours.set(term().id),
                                                    children: () => h('span', {}, () => term().label)
                                                })
                                            )
                                        })
                                    )
                                ),
                                Field({
                                    id: 'admin-notice-why',
                                    get label() { return locale.t('admin.staff.reason'); },
                                    get hint() { return locale.t('admin.staff.reasonHint'); },
                                    get error() { return whyTold(); },
                                    children: () => TextArea({
                                        id: 'admin-notice-why',
                                        get value() { return why(); },
                                        get maxlength() { return 500; },
                                        get invalid() { return whyTold() !== null; },
                                        get describedBy()
                                        {
                                            return whyTold() !== null
                                                ? 'admin-notice-why-error'
                                                : 'admin-notice-why-hint';
                                        },
                                        get onInput() { return typedWhy; }
                                    })
                                }),
                                Button({
                                    variant: 'primary',
                                    class: 'self-start',
                                    onClick: () => void put(),
                                    children: () => sendWords()
                                })
                            ]
                        })
                    )
                })
            )
        );
    });
}
