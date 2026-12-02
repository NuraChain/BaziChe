import { createMemo, h, Show, componentScope } from 'azerothjs';

import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useSettings } from '../../account/stores/settings.store.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import ChatList from './chat-list.component.ts';

/**
 * The conversations beside a thread on a desktop, which fold to a column of faces.
 *
 * The page's heading stays in the page when the list is folded, read and not drawn, so the chats
 * page keeps its one heading.
 */
export default function ChatPane(props: { active?: string; main?: boolean })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const settings = useSettings();
        const open = createMemo(() => settings.settings().chatListOpen);
        const folded = createMemo(() => !open());
        const heading = createMemo(() => open() ? 'min-w-0 flex-1 truncate text-ui-xl font-bold text-text' : 'sr-only');
        const toggle = () => settings.update({ chatListOpen: !open() });

        return h('aside',
            {
                class: () => `flex shrink-0 flex-col border-e border-line bg-void ${ open() ? 'w-[22rem]' : 'w-[4.75rem]' }`,
                'aria-label': () => locale.t('app.nav.chats'),
                'data-folded': () => folded() ? '' : undefined
            },
            h('div',
                {
                    class: () => `flex shrink-0 items-center gap-1 pb-1.5 pt-3 ${ open() ? 'pe-2 ps-4' : 'justify-center' }`
                },
                Show({
                    get when() { return props.main === true; },
                    fallback: () => h('h2', { class: () => heading() }, () => locale.t('app.nav.chats')),
                    children: () => h('h1', { class: () => heading() }, () => locale.t('app.nav.chats'))
                }),
                IconButton({
                    get icon() { return open() ? 'sidebar-close' : 'sidebar-open'; },
                    get label() { return locale.t(open() ? 'chats.fold' : 'chats.unfold'); },
                    variant: 'ghost',
                    flip: true,
                    get tipSide() { return open() ? 'bottom' : 'end'; },
                    get expanded() { return open(); },
                    get onClick() { return toggle; }
                })
            ),
            ChatList({
                pane: true,
                get folded() { return folded(); },
                get active() { return props.active; },
                class: 'min-h-0 flex-1'
            })
        );
    });
}
