import { createSignal, createMemo, h, Show, componentScope } from 'azerothjs';

import { CHANNEL_TEXT_MOST } from '../../../../../backend/src/contract.ts';
import type { FileDraft } from '../../chat/data/chat.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';
import { useChannels } from '../stores/channels.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import FileSheet from '../../chat/components/file-sheet.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import TextArea from '../../../shared/ui/text-area.component.ts';
import PollSheet from './poll-sheet.component.ts';

/**
 * What the owner and the admins post with: words, the paperclip (the chat's own sheet, which posts
 * here with the caption), and a poll. A file going up says how far it has got.
 */
export default function ChannelComposer(props: { slug: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const channels = useChannels();
        const overlay = useOverlay();
        const toasts = useToasts();
        const [text, setText] = createSignal('');
        const [busy, setBusy] = createSignal(false);
        let picker: HTMLInputElement | null = null;
        const empty = createMemo(() => text().trim() === '');
        const uploading = createMemo(() => channels.uploading());
        const send = async () =>
        {
            if (empty() || busy())
            {
                return;
            }

            setBusy.set(true);

            try
            {
                await channels.post(props.slug, text());
                setText.set('');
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

        const attach = (file: File | undefined) =>
        {
            if (file === undefined)
            {
                return;
            }

            overlay.open(FileSheet, {
                room: props.slug,
                files: [file],
                caption: text(),
                onSent: () => setText.set(''),
                onSend: (draft: FileDraft, caption: string) => channels.postFile(props.slug, draft, caption).catch((error: unknown) =>
                {
                    toasts.show({ kind: 'warning', text: locale.t(whyFailed(error)) });
                })
            }, { label: locale.t('chat.attach'), id: 'file-sheet' });
        };

        return h('div', { class: 'flex flex-col gap-1.5', 'data-channel-composer': true },
            Show({
                get when() { return uploading() !== null; },
                children: () => h('div',
                    {
                        class: 'h-1 overflow-hidden rounded-full bg-line',
                        role: 'progressbar',
                        'aria-valuemin': '0',
                        'aria-valuemax': '100',
                        'aria-label': () => locale.t('channels.uploading'),
                        'aria-valuenow': () => Math.round((uploading() ?? 0) * 100)
                    },
                    h('span',
                        {
                            class: 'block h-full bg-accent transition-[width]',
                            style: () => `width: ${ Math.round((uploading() ?? 0) * 100) }%`
                        }
                    )
                )
            }),
            h('form',
                {
                    class: 'flex items-end gap-0.5 rounded-[1.375rem] border border-line-strong bg-field p-1 focus-within:border-accent/70',
                    onSubmit: (event: SubmitEvent) =>
                    {
                        event.preventDefault();
                        void send();
                    }
                },
                IconButton({
                    icon: 'attach',
                    get label() { return locale.t('chat.attach'); },
                    variant: 'ghost',
                    class: 'rounded-full! text-muted hover:text-text',
                    onClick: () => picker?.click()
                }),
                h('input',
                    {
                        type: 'file',
                        class: 'hidden',
                        tabindex: '-1',
                        'aria-hidden': 'true',
                        ref: (element: HTMLInputElement) => picker = element,
                        onChange: (event: Event) =>
                        {
                            const input = event.currentTarget as HTMLInputElement;
                            attach(input.files?.[0]);
                            input.value = '';
                        }
                    }
                ),
                IconButton({
                    icon: 'poll',
                    get label() { return locale.t('channels.poll.new'); },
                    variant: 'ghost',
                    class: 'rounded-full! text-muted hover:text-text',
                    onClick: () => overlay.open(
                        PollSheet,
                        { slug: props.slug },
                        { label: locale.t('channels.poll.new'), kind: 'sheet' }
                    )
                }),
                TextArea({
                    get value() { return text(); },
                    onInput: (value) => setText.set(value),
                    get placeholder() { return locale.t('channels.composer'); },
                    get label() { return locale.t('channels.composer'); },
                    get maxlength() { return CHANNEL_TEXT_MOST; },
                    enterkeyhint: 'send',
                    class: 'min-w-0 flex-1 border-0! bg-transparent! py-0! ps-1! pe-1!',
                    onEnter: () => void send()
                }),
                IconButton({
                    icon: 'send',
                    get label() { return locale.t('chat.send'); },
                    get variant() { return empty() ? 'ghost' : 'primary'; },
                    flip: true,
                    class: 'rounded-full!',
                    get disabled() { return empty() || busy(); },
                    onClick: () => void send()
                })
            )
        );
    });
}
