import { createResource, Link, useNavigate, createSignal, createMemo, h, Show, For, componentScope } from 'azerothjs';

import { BODY_LIMIT, SUBJECT_LIMIT, SUPPORT_STATES, type SupportStatus } from '../../../../../backend/src/contract.ts';
import { client } from '../../../shared/api/api.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Badge from '../../../shared/ui/badge.ts';
import Button from '../../../shared/ui/button.ts';
import FilterBar from '../../../shared/ui/filter-bar.ts';
import type { Tone } from '../../../shared/ui/variants.ts';
import ErrorState from '../../../shared/ui/error-state.ts';
import Input from '../../../shared/ui/input.ts';

/** Waiting on the team reads gold, answered reads live, closed reads quiet. */
const STATUS_TONE: Record<SupportStatus, Tone> = { open: 'gold', answered: 'live', closed: 'neutral' };

export default function TicketList(props: { staff: boolean; base: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const { navigate } = useNavigate();
        const [status, setStatus] = createSignal<SupportStatus | 'all'>(props.staff ? 'open' : 'all');
        const [page, setPage] = createSignal(1);
        const [subject, setSubject] = createSignal('');
        const [body, setBody] = createSignal('');
        const [writing, setWriting] = createSignal(false);
        const [sending, setSending] = createSignal(false);
        const [failed, setFailed] = createSignal(false);
        let request = '';
        const list = createResource(() => { const statusNow = status(); return ({ page: String(page()), ...(statusNow === 'all' ? {} : { status: statusNow }) }); },
            (query) => props.staff ? client.admin.supportQueue({ query }) : client.support.mine({ query }), { name: 'support.list' });
        const result = createMemo(() => list.data());
        const ready = createMemo(() => subject().trim() !== '' && body().trim() !== '' && !sending());
        const open = async () =>
        {
            if (!ready()) { return; }
            setSending.set(true);
            setFailed.set(false);
            request ||= crypto.randomUUID();
            try
            {
                const ticket = await client.support.open({ input: { requestId: request, subject: subject(), body: body() } });
                navigate(props.base + '/' + ticket.id);
            }
            catch
            {
                setFailed.set(true);
            }
            finally
            {
                setSending.set(false);
            }
        };

        return h('section', { class: 'flex min-w-0 flex-col gap-5' },
            h('header', { class: 'flex flex-wrap items-center justify-between gap-3' },
                // A player's support page is named by the bar above it; the staff's list keeps its heading.
                Show({
                    get when() { return props.staff; },
                    children: () => h('h1', { class: 'title text-ui-2xl text-text' }, () => locale.t('support.title'))
                }),
                Show({
                    get when() { return !props.staff && !writing(); },
                    children: () => Button({
                        variant: 'primary',
                        leading: 'add',
                        onClick: () => setWriting.set(true),
                        children: () => locale.t('support.new')
                    })
                })
            ),
            Show({
                get when() { return writing(); },
                children: () => h('form',
                    {
                        class: 'flex flex-col gap-3 rounded-panel border border-line bg-field p-4',
                        onSubmit: (event: SubmitEvent) =>
                        {
                            event.preventDefault();
                            void open();
                        }
                    },
                    h('label', { class: 'text-ui-sm font-semibold text-text', for: 'support-subject' },
                        () => locale.t('support.subject')
                    ),
                    Input({
                        id: 'support-subject',
                        get value() { return subject(); },
                        onInput: (s) => setSubject.set(s),
                        get placeholder() { return locale.t('support.subjectHint'); },
                        get maxlength() { return SUBJECT_LIMIT; },
                        get disabled() { return sending(); }
                    }),
                    h('label', { class: 'text-ui-sm font-semibold text-text', for: 'support-body' },
                        () => locale.t('support.message')
                    ),
                    h('textarea',
                        {
                            id: 'support-body',
                            // Empty, the box (its placeholder and caret) follows the page; typed in, it follows the text.
                            dir: () => body() === '' ? locale.dir() : 'auto',
                            class: 'w-full rounded-control border border-line bg-sunk p-3 text-text placeholder:text-faint',
                            placeholder: () => locale.t('support.messageHint'),
                            rows: () => 5,
                            maxlength: BODY_LIMIT,
                            value: () => body(),
                            disabled: () => sending(),
                            onInput: (event: InputEvent) => setBody.set(
                                (event.currentTarget as HTMLTextAreaElement).value
                            )
                        }
                    ),
                    Show({
                        get when() { return failed(); },
                        children: () => h('p', { role: 'alert', class: 'text-danger' },
                            () => locale.t('common.actionFailed')
                        )
                    }),
                    h('div', { class: 'flex flex-wrap gap-2' },
                        Button({
                            submit: true,
                            variant: 'primary',
                            get disabled() { return !ready(); },
                            children: () => locale.t('support.submit')
                        }),
                        Button({
                            get disabled() { return sending(); },
                            onClick: () => setWriting.set(false),
                            children: () => locale.t('common.cancel')
                        })
                    )
                )
            }),
            // The states slide in one row, as every other filter in the app does.
            FilterBar({
                get items() { return (['all', ...SUPPORT_STATES] as const).map((one) => ({ id: one, label: locale.t(`support.${ one }`) })); },
                get value() { return status(); },
                get label() { return locale.t('support.title'); },
                onChange: (id) =>
                {
                    setPage.set(1);
                    setStatus.set(id as SupportStatus | 'all');
                }
            }),
            Show({
                get when() { return list.error(); },
                children: () => ErrorState({ get error() { return list.error(); }, onRetry: () => void list.refetch() })
            }),
            Show({
                get when() { return list.error() ? null : result(); },
                children: (found) => [
                    Show({
                        get when() { return found().tickets.length === 0; },
                        children: () => h('p', { class: 'text-muted' }, () => locale.t('support.empty'))
                    }),
                    // Each request a card: its subject, where it stands, and when it last moved.
                    h('ul', { class: 'flex flex-col gap-2.5' },
                        For({
                            get each() { return found().tickets; },
                            key: (row) => row.id,
                            children: (row) => h('li', {},
                                Link({
                                    get to() { return props.base + '/' + row().id; },
                                    class: 'flex flex-col gap-2 rounded-tile border border-line bg-field p-4 transition-colors duration-150 hover:border-line-strong',
                                    children: () => [
                                        h('span', { class: 'flex items-start justify-between gap-3' },
                                            h('strong', { class: 'min-w-0 flex-1 break-words text-ui-md text-text rtl:text-right', dir: 'auto' },
                                                () => row().subject
                                            ),
                                            Badge({
                                                get text() { return locale.t(`support.${ row().status }`); },
                                                get tone() { return STATUS_TONE[row().status]; },
                                                dot: true
                                            })
                                        ),
                                        h('span', { class: 'flex items-center justify-between gap-3 text-ui-xs text-muted' },
                                            Show({
                                                get when() { return props.staff; },
                                                fallback: () => h('span', {}),
                                                children: () => h('bdi', {}, '@', () => row().owner)
                                            }),
                                            h('time', { datetime: () => row().updatedAt },
                                                () => locale.date(new Date(row().updatedAt))
                                            )
                                        )
                                    ]
                                })
                            )
                        })
                    ),
                    h('div', { class: 'flex gap-2' },
                        Show({
                            get when() { return page() > 1; },
                            children: () => Button({
                                onClick: () => setPage(__p => __p - (1)),
                                children: () => locale.t('page.previous')
                            })
                        }),
                        Show({
                            get when() { return found().more; },
                            children: () => Button({ onClick: () => setPage(__p => __p + (1)), children: () => locale.t('page.next') })
                        })
                    )
                ]
            }),
            Show({
                get when() { return !result() && !list.error(); },
                children: () => h('p', { role: 'status' }, () => locale.t('common.loading'))
            })
        );
    });
}
