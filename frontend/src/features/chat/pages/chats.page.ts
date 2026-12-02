import { useHead, createMemo, Show, h, componentScope } from 'azerothjs';

import Page from '../../../shared/ui/page.component.ts';
import PageHeader from '../../../shared/ui/page-header.component.ts';
import ChatList from '../components/chat-list.component.ts';
import ChatPane from '../components/chat-pane.component.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { CHAT_WELL } from '../../../shared/ui/variants.ts';
import { useChat } from '../stores/chat.store.ts';
import { useDevice } from '../../../shared/stores/device.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePresence } from '../../social/stores/presence.store.ts';

export default function ChatsPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const chat = useChat();
        const presence = usePresence();
        const device = useDevice();

        useHead({ title: () => locale.t('app.nav.chats') });
        const split = createMemo(() => device.posture() === 'sidebar');

        return Show({
            get when() { return split(); },
            fallback: () => Page({
                get label() { return locale.t('app.nav.chats'); },
                onRefresh: () =>
                {
                    void chat.refresh();
                    presence.refresh();
                },
                children: () => [
                    PageHeader({
                        get title() { return locale.t('app.nav.chats'); },
                        get lead() { return locale.t('chats.lead'); }
                    }),
                    ChatList()
                ]
            }),
            children: () => Page({
                get padded() { return false; },
                fill: true,
                get label() { return locale.t('app.nav.chats'); },
                class: 'flex',
                children: () => h('div', { class: 'flex h-full min-h-0 w-full' },
                    ChatPane({ main: true }),
                    h('div',
                        {
                            class: [
                                CHAT_WELL,
                                'flex min-w-0 flex-1 flex-col items-center justify-center gap-3 px-6 text-center'
                            ].join(' ')
                        },
                        h('span',
                            {
                                class: 'flex h-16 w-16 items-center justify-center rounded-full border border-line bg-field text-accent shadow-1'
                            },
                            Icon({ name: 'chats', get size() { return 28; } })
                        ),
                        h('p', { class: 'text-ui-lg font-semibold text-text' }, () => locale.t('chats.pick')),
                        h('p', { class: 'max-w-xs text-ui-sm text-muted' }, () => locale.t('chats.pickLead'))
                    )
                )
            })
        });
    });
}
