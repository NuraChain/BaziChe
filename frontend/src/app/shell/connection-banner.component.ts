import { createMemo, Show, h, componentScope } from 'azerothjs';

import Icon from '../../shared/icons/icon.component.ts';
import type { IconName } from '../../shared/icons/registry.ts';
import type { MessageKey } from '../../locales/en.ts';
import Spinner from '../../shared/ui/spinner.component.ts';
import type { ConnectionState } from '../../shared/api/connection.store.ts';
import { useConnection } from '../../shared/api/connection.store.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';

interface Notice
{
    tone: string;
    icon: IconName | null;
    text: MessageKey;
    urgent: boolean;
}

const NOTICES: Record<Exclude<ConnectionState, 'online'>, Notice> =
{
    offline: { tone: 'bg-danger/15 text-danger', icon: 'wifi-off', text: 'connection.offline', urgent: true },
    reconnecting: { tone: 'bg-accent/15 text-accent', icon: null, text: 'connection.reconnecting', urgent: false },
    unreached: { tone: 'bg-accent/15 text-accent', icon: null, text: 'connection.unreached', urgent: false },
    restored: { tone: 'bg-live/15 text-live', icon: 'selected', text: 'connection.restored', urgent: false }
};

export default function ConnectionBanner()
{
    return componentScope(() =>
    {
        const connection = useConnection();
        const locale = useLocale();
        const state = createMemo(() => connection.state());
        const notice = createMemo(() =>
        {
            const stateNow = state();
            return stateNow === 'online' ? null : NOTICES[stateNow];
        });

        return Show({
            get when() { return notice() !== null; },
            children: () => h('div',
                {
                    role: 'status',
                    class: () => [
                        'z-banner flex items-center justify-center gap-2 px-4 py-2 text-ui-sm font-semibold',
                        notice()!.tone
                    ].join(' '),
                    'aria-live': () => notice()!.urgent ? 'assertive' : 'polite'
                },
                Show({
                    get when() { return notice()?.icon != null; },
                    fallback: () => Spinner({ get size() { return 14; } }),
                    children: () => Icon({ get name() { return notice()!.icon!; }, get size() { return 16; } })
                }),
                h('span', {}, () => locale.t(notice()!.text))
            )
        });
    });
}
