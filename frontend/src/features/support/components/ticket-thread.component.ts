import { createResource, createSignal, createMemo, h, Show, For, componentScope } from 'azerothjs';

import { BODY_LIMIT } from '../../../../../backend/src/contract.ts';
import { ApiError, client } from '../../../shared/api/api.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Button from '../../../shared/ui/button.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';

export default function TicketThread(props: { staff: boolean; base: string; id: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const [before, setBefore] = createSignal('');
        const [body, setBody] = createSignal('');
        const [sending, setSending] = createSignal(false);
        const [failure, setFailure] = createSignal<'support.closed' | 'common.actionFailed' | null>(null);
        let request = '';
        const detail = createResource(() => ({ id: props.id, before: before() }), (key) =>
        {
            const args = { params: { id: key.id }, query: key.before === '' ? {} : { before: key.before } };
            return props.staff ? client.admin.supportThread(args) : client.support.thread(args);
        }, { name: 'support.thread' });
        const result = createMemo(() => detail.data());
        const ready = createMemo(() => body().trim() !== '' && !sending());
        const send = async (close: boolean) =>
        {
            if (sending() || (!close && !ready())) { return; }
            setSending.set(true);
            setFailure.set(null);
            const params = { id: props.id };
            try
            {
                if (close)
                {
                    await client.admin.supportClose({ params });
                }
                else
                {
                    request ||= crypto.randomUUID();
                    const input = { requestId: request, body: body() };
                    await (props.staff ? client.admin.supportAnswer({ params, input }) : client.support.reply({ params, input }));
                    request = '';
                    setBody.set('');
                }
                setBefore.set('');
                await detail.refetch();
            }
            catch (error)
            {
                setFailure.set(error instanceof ApiError && error.code === 'support-closed' ? 'support.closed' : 'common.actionFailed');
                if (failure() === 'support.closed')
                {
                    void detail.refetch();
                }
            }
            finally
            {
                setSending.set(false);
            }
        };

        return h('section', { class: 'flex min-w-0 flex-col gap-5' },
            h('div', { class: 'flex flex-wrap justify-between gap-2' },
                Button({
                    get to() { return props.base; },
                    leading: 'back',
                    variant: 'ghost',
                    children: () => locale.t('support.title')
                }),
                Button({
                    onClick: () => void detail.refetch(),
                    leading: 'refresh',
                    variant: 'ghost',
                    children: () => locale.t('support.refresh')
                })
            ),
            Show({
                get when() { return detail.error(); },
                children: () => ErrorState({ get error() { return detail.error(); }, onRetry: () => void detail.refetch() })
            }),
            Show({
                get when() { return detail.error() ? null : result(); },
                children: (shown) => [
                    h('header', { class: 'flex flex-col gap-1' },
                        h('h1', { class: 'title break-words text-ui-2xl text-text', dir: 'auto' },
                            () => shown().ticket.subject
                        ),
                        h('p', { class: 'flex flex-wrap items-center gap-2 text-ui-sm text-muted' },
                            h('bdi', {}, '@', () => shown().ticket.owner),
                            h('span', {}, () => locale.t(`support.${ shown().ticket.status }`))
                        )
                    ),
                    Show({
                        get when() { return shown().older; },
                        children: () => Button({
                            onClick: () => setBefore.set(String(shown().messages[0]!.sequence)),
                            children: () => locale.t('support.older')
                        })
                    }),
                    h('ol', { class: 'flex flex-col gap-3' },
                        For({
                            get each() { return shown().messages; },
                            key: (message) => message.sequence,
                            children: (message) => h('li', { class: 'min-w-0 rounded-panel border border-line bg-field p-4' },
                                h('div', { class: 'mb-2 flex flex-wrap items-center justify-between gap-2 text-ui-sm' },
                                    h('strong', { dir: () => message().staff ? undefined : 'ltr' },
                                        () => message().staff ? locale.t('support.staff') : '@' + shown().ticket.owner
                                    ),
                                    h('time', { class: 'text-muted', datetime: () => message().at },
                                        () => locale.date(
                                            new Date(message().at),
                                            { dateStyle: 'medium', timeStyle: 'short' }
                                        )
                                    )
                                ),
                                h('p', { dir: 'auto', class: 'whitespace-pre-wrap break-words text-text' },
                                    () => message().body
                                )
                            )
                        })
                    ),
                    Show({
                        get when() { return before() !== ''; },
                        children: () => Button({ onClick: () => setBefore.set(''), children: () => locale.t('support.latest') })
                    }),
                    Show({
                        get when() { return shown().ticket.status !== 'closed' && before() === ''; },
                        children: () => h('form',
                            {
                                class: 'flex flex-col gap-3',
                                onSubmit: (event: SubmitEvent) =>
                                {
                                    event.preventDefault();
                                    void send(false);
                                }
                            },
                            h('label', { for: 'support-reply', class: 'font-semibold text-text' },
                                () => locale.t('support.reply')
                            ),
                            h('textarea',
                                {
                                    id: 'support-reply',
                                    dir: 'auto',
                                    class: 'w-full rounded-control border border-line bg-field p-3 text-text',
                                    rows: () => 4,
                                    maxlength: BODY_LIMIT,
                                    value: () => body(),
                                    disabled: () => sending(),
                                    onInput: (event: InputEvent) => setBody.set(
                                        (event.currentTarget as HTMLTextAreaElement).value
                                    )
                                }
                            ),
                            h('div', { class: 'flex flex-wrap items-center justify-between gap-2' },
                                Button({
                                    submit: true,
                                    variant: 'primary',
                                    get disabled() { return !ready(); },
                                    children: () => locale.t('support.send')
                                }),
                                Show({
                                    get when() { return props.staff; },
                                    children: () => Button({
                                        get disabled() { return sending(); },
                                        onClick: () => void send(true),
                                        children: () => locale.t('support.close')
                                    })
                                })
                            )
                        )
                    })
                ]
            }),
            Show({
                get when() { return failure(); },
                children: (why) => h('p', { role: 'alert', class: 'text-danger' }, () => locale.t(why()))
            }),
            Show({
                get when() { return !result() && !detail.error(); },
                children: () => h('p', { role: 'status' }, () => locale.t('common.loading'))
            })
        );
    });
}
