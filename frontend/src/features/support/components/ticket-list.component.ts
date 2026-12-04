import { createResource, Link, useNavigate, createSignal, createMemo, h, Show, For, componentScope } from 'azerothjs';

import { BODY_LIMIT, SUBJECT_LIMIT, SUPPORT_STATES, type SupportStatus } from '../../../../../backend/src/contract.ts';
import { client } from '../../../shared/api/api.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Button from '../../../shared/ui/button.ts';
import ErrorState from '../../../shared/ui/error-state.ts';
import Input from '../../../shared/ui/input.ts';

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
                        get maxlength() { return SUBJECT_LIMIT; },
                        get disabled() { return sending(); }
                    }),
                    h('label', { class: 'text-ui-sm font-semibold text-text', for: 'support-body' },
                        () => locale.t('support.message')
                    ),
                    h('textarea',
                        {
                            id: 'support-body',
                            dir: 'auto',
                            class: 'w-full rounded-control border border-line bg-sunk p-3 text-text',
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
            h('div', { class: 'flex flex-wrap gap-2' },
                For({
                    each: ['all' as const, ...SUPPORT_STATES],
                    key: (one) => one,
                    children: (one) => h('span', {},
                        Button({
                            size: 'sm',
                            get pressed() { return status() === one(); },
                            onClick: () =>
                            {
                                setPage.set(1);
                                setStatus.set(one());
                            },
                            children: () => locale.t(`support.${ one() }`)
                        })
                    )
                })
            ),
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
                    h('ul', { class: 'divide-y divide-line' },
                        For({
                            get each() { return found().tickets; },
                            key: (row) => row.id,
                            children: (row) => h('li', {},
                                Link({
                                    get to() { return props.base + '/' + row().id; },
                                    class: 'flex min-h-14 flex-wrap items-center justify-between gap-2 py-3 hover:text-accent',
                                    children: () => [
                                        h('span', { class: 'min-w-0 flex-1' },
                                            h('strong', { class: 'block break-words', dir: 'auto' },
                                                () => row().subject
                                            ),
                                            Show({
                                                get when() { return props.staff; },
                                                children: () => h('bdi', { class: 'text-ui-sm text-muted' },
                                                    '@',
                                                    () => row().owner
                                                )
                                            })
                                        ),
                                        h('span', { class: 'text-ui-sm text-muted' },
                                            () => locale.t(`support.${ row().status }`)
                                        ),
                                        h('time', { class: 'text-ui-xs text-muted', datetime: () => row().updatedAt },
                                            () => locale.date(new Date(row().updatedAt))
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
