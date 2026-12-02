import { createSignal, createMemo, h, For, Show, componentScope } from 'azerothjs';

import { POLL_ANSWER_MOST, POLL_ANSWERS_LEAST, POLL_ANSWERS_MOST, POLL_QUESTION_MOST } from '../../../../../backend/src/contract.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';
import { useChannels } from '../stores/channels.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import Button from '../../../shared/ui/button.component.ts';
import Field from '../../../shared/ui/field.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import Input from '../../../shared/ui/input.component.ts';
import SheetHeader from '../../../shared/ui/sheet-header.component.ts';
import Toggle from '../../../shared/ui/switch.component.ts';

/**
 * A poll, asked: the question, 2 to 10 different answers, whether it is anonymous (nobody in the
 * channel sees who chose what) and whether it takes several answers.
 */
export default function PollSheet(props: OverlayProps & { slug: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const channels = useChannels();
        const toasts = useToasts();
        const [question, setQuestion] = createSignal('');
        const [answers, setAnswers] = createSignal(['', '']);
        const [anonymous, setAnonymous] = createSignal(true);
        const [multiple, setMultiple] = createSignal(false);
        const [busy, setBusy] = createSignal(false);
        const given = createMemo(() => answers().map((one) => one.trim()).filter((one) => one !== ''));
        const different = createMemo(() =>
        {
            const givenNow = given();
            return new Set(givenNow.map((one) => one.toLocaleLowerCase())).size === givenNow.length;
        });
        const ready = createMemo(() => question().trim() !== '' && given().length >= POLL_ANSWERS_LEAST && different() && !busy());
        const roomy = createMemo(() => answers().length < POLL_ANSWERS_MOST);
        const set = (at: number, value: string) =>
        {
            setAnswers.set(answers().map((one, index) => (index === at ? value : one)));
        };

        const drop = (at: number) =>
        {
            setAnswers.set(answers().filter((_, index) => index !== at));
        };

        const send = async () =>
        {
            if (!ready())
            {
                return;
            }

            setBusy.set(true);

            try
            {
                await channels.postPoll(props.slug, { question: question().trim(), answers: given(), anonymous: anonymous(), multiple: multiple() });
                props.close(true);
            }
            catch (error)
            {
                toasts.show({ kind: 'warning', text: locale.t(whyFailed(error)) });
            }
            finally
            {
                setBusy.set(false);
            }
        };
        const rows = createMemo(() => answers().map((value, at) => ({ value, at })));

        return h('form',
            {
                class: 'flex flex-col gap-4 p-5',
                'data-poll-sheet': true,
                onSubmit: (event: SubmitEvent) =>
                {
                    event.preventDefault();
                    void send();
                }
            },
            SheetHeader({ get title() { return locale.t('channels.poll.new'); }, onClose: () => props.close() }),
            Field({
                id: 'poll-question',
                get label() { return locale.t('channels.poll.question'); },
                children: () => Input({
                    id: 'poll-question',
                    get value() { return question(); },
                    onInput: (value) => setQuestion.set(value),
                    get maxlength() { return POLL_QUESTION_MOST; },
                    get placeholder() { return locale.t('channels.poll.questionPlaceholder'); }
                })
            }),
            h('fieldset', { class: 'flex flex-col gap-2' },
                h('legend', { class: 'mb-1 text-ui-sm font-semibold text-text' },
                    () => locale.t('channels.poll.answers')
                ),
                For({
                    get each() { return rows(); },
                    key: (row) => `${ row.at }`,
                    children: (row) => h('div', { class: 'flex items-center gap-1' },
                        Input({
                            get value() { return row().value; },
                            onInput: (value) => set(row().at, value),
                            get maxlength() { return POLL_ANSWER_MOST; },
                            get label() { return locale.t('channels.poll.answer', { n: locale.n(row().at + 1) }); },
                            get placeholder()
                            {
                                return locale.t('channels.poll.answer', { n: locale.n(row().at + 1) });
                            },
                            class: 'flex-1'
                        }),
                        Show({
                            get when() { return answers().length > POLL_ANSWERS_LEAST; },
                            children: () => IconButton({
                                icon: 'close',
                                get label() { return locale.t('channels.poll.removeAnswer'); },
                                variant: 'ghost',
                                size: 'sm',
                                onClick: () => drop(row().at)
                            })
                        })
                    )
                }),
                Show({
                    get when() { return roomy(); },
                    children: () => Button({
                        variant: 'ghost',
                        size: 'sm',
                        leading: 'add',
                        onClick: () => setAnswers.set([...answers(), '']),
                        children: () => locale.t('channels.poll.addAnswer')
                    })
                }),
                Show({
                    get when() { return !different(); },
                    children: () => h('p', { class: 'text-ui-xs text-danger', role: 'alert' },
                        () => locale.t('channels.poll.same')
                    )
                })
            ),
            Toggle({
                get checked() { return anonymous(); },
                get label() { return locale.t('channels.poll.anonymousLabel'); },
                get description() { return locale.t('channels.poll.anonymousLead'); },
                onChange: (checked) => setAnonymous.set(checked)
            }),
            Toggle({
                get checked() { return multiple(); },
                get label() { return locale.t('channels.poll.multipleLabel'); },
                onChange: (checked) => setMultiple.set(checked)
            }),
            Button({
                variant: 'primary',
                block: true,
                submit: true,
                get disabled() { return !ready(); },
                get loading() { return busy(); },
                children: () => locale.t('channels.poll.post')
            })
        );
    });
}
