import { createMemo, createSignal, h, For, Show, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import { useChat } from '../stores/chat.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import SheetHeader from '../../../shared/ui/sheet-header.component.ts';

/**
 * How long a message in this room lasts.
 *
 * A property of the ROOM, changeable by anybody in it. The version where each browser decides for
 * its own messages is the one that reads as broken: somebody turns it on, watches their own lines
 * vanish, and the other half of the conversation sits there forever.
 *
 * The copy says what this does NOT do before it says what it does. A disappearing message reads as
 * a promise that the words are recallable, and they are not - anybody who saw one can screenshot it
 * or simply remember it. What is real is narrower and still worth having: the row leaves this
 * server and it leaves the thread of everybody following the rule.
 */

type ExpiryLabel = 'expiry.off' | 'expiry.hour' | 'expiry.day' | 'expiry.week';

const CHOICES: { id: string; seconds: number | null; label: ExpiryLabel }[] = [
    { id: 'off', seconds: null, label: 'expiry.off' },
    { id: 'hour', seconds: 3600, label: 'expiry.hour' },
    { id: 'day', seconds: 86_400, label: 'expiry.day' },
    { id: 'week', seconds: 604_800, label: 'expiry.week' }
];

export default function ExpirySheet(props: OverlayProps & { conversationId: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const chat = useChat();
        const current = createMemo(() => chat.expireAfter(props.conversationId));
        const [busy, setBusy] = createSignal(false);
        const choose = async (seconds: number | null) =>
        {
            if (busy())
            {
                return;
            }
            setBusy.set(true);
            const done = await attempt(chat.setExpiry(props.conversationId, seconds));
            setBusy.set(false);
            if (done)
            {
                props.close(true);
            }
        };

        return h('div', { class: 'flex flex-col gap-5 p-5' },
            SheetHeader({
                get title() { return locale.t('expiry.title'); },
                get lead() { return locale.t('expiry.lead'); },
                onClose: () => props.close(false)
            }),
            h('ul', { class: 'flex flex-col gap-2' },
                For({
                    get each() { return CHOICES; },
                    key: (choice) => choice.id,
                    children: (choice) => h('li', {},
                        h('button',
                            {
                                type: 'button',
                                class: () => [
                                    'flex w-full cursor-pointer items-center gap-3 rounded-tile border px-3 py-3 text-start text-ui-base disabled:cursor-wait disabled:opacity-60 coarse:py-4',
                                    choice().seconds === current()
                                        ? 'border-accent bg-accent/10 text-text'
                                        : 'border-line bg-field text-muted'
                                ].join(' '),
                                disabled: () => busy(),
                                'aria-pressed': () => choice().seconds === current(),
                                onClick: () => void choose(choice().seconds)
                            },
                            Icon({
                                get name() { return choice().seconds === null ? 'close' : 'timer'; },
                                get size() { return 16; },
                                class: 'shrink-0'
                            }),
                            h('span', { class: 'flex-1' }, () => locale.t(choice().label)),
                            Show({
                                get when() { return choice().seconds === current(); },
                                children: () => Icon({ name: 'check-circle', get size() { return 16; }, class: 'shrink-0 text-accent' })
                            })
                        )
                    )
                })
            ),
            h('div', { class: 'flex flex-col gap-2' },
                h('p', { class: 'flex items-start gap-2 text-ui-xs text-faint' },
                    Icon({ name: 'alert', get size() { return 13; }, class: 'mt-0.5 shrink-0' }),
                    h('span', {}, () => locale.t('expiry.honest'))
                ),
                h('p', { class: 'flex items-start gap-2 text-ui-xs text-faint' },
                    Icon({ name: 'info', get size() { return 13; }, class: 'mt-0.5 shrink-0' }),
                    h('span', {}, () => locale.t('expiry.past'))
                )
            )
        );
    });
}
