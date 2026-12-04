import { useHead, h, Show, componentScope } from 'azerothjs';

import Page from '../../../shared/ui/page.ts';
import BrandLogo from '../../../shared/ui/brand-logo.ts';
import BrandMark from '../../../shared/ui/brand-mark.ts';
import IconButton from '../../../shared/ui/icon-button.ts';
import { useDevice } from '../../../shared/stores/device.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useNotifications } from '../../notifications/stores/notifications.store.ts';

/**
 * Home: only the brand and the way to the notifications, on a phone where no side bar carries them.
 * Everything else lives on its own tab (Games, Chats, Profile), so Home does not repeat it.
 */
export default function HomePage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const device = useDevice();
        const notifications = useNotifications();

        useHead({ title: () => locale.t('app.nav.home') });

        return Page({
            get label() { return locale.t('app.nav.home'); },
            children: () => Show({
                get when() { return device.posture() === 'phone'; },
                children: () => h('div', { class: 'flex items-center gap-1.5' },
                    h('span', { class: 'flex min-w-0 flex-1 items-center gap-2.5' },
                        BrandLogo({ size: 'md' }),
                        BrandMark({ class: 'truncate text-ui-lg text-text' })
                    ),
                    IconButton({
                        icon: 'bell',
                        get label() { return locale.t('app.nav.notifications'); },
                        to: '/app/notifications',
                        get count() { return notifications.unread(); }
                    })
                )
            })
        });
    });
}
