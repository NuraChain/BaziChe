import { createSignal, createMemo, onMount, h, Show, componentScope } from 'azerothjs';

import Icon from '../../shared/icons/icon.component.ts';
import { keepReach } from '../../features/notifications/lib/push.ts';
import { allowNotices, noticesAllowed, noticesBlocked, noticesSupported } from '../../features/admin/lib/system-notice.ts';
import { isAppleMobile } from '../../shared/lib/webkit.ts';
import { useDevice } from '../../shared/stores/device.store.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import { useSettings } from '../../features/account/stores/settings.store.ts';
import Button from '../../shared/ui/button.component.ts';

/**
 * Asks once, on this device, to be told things while Baziche is closed.
 *
 * Only a tap may ask a browser for permission, so this is a strip with a button rather than a
 * prompt on arrival. A browser that already lets this site notify, as one that was told yes before
 * does, is not asked again: it is simply turned on. Turned on, the device subscribes to the server's
 * push, which is what reaches it with every tab closed; "Not now" is remembered and never asked again
 * here, and the switch in Settings stays the way to change it either way.
 *
 * Android's browsers notify from a tab and from the installed app alike. An iPhone or an iPad
 * notifies only from the app added to the Home Screen, so in a Safari tab, where there is nothing
 * to ask, the strip says how to add it instead; opened from the Home Screen, it asks as anywhere.
 */
export default function NotifyAskStrip()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const settings = useSettings();
        const device = useDevice();
        const [busy, setBusy] = createSignal(false);
        const homeScreen = createMemo(() => isAppleMobile() && !device.standalone() && !noticesSupported() && !settings.settings().notifyAsked);
        const asking = createMemo(() => noticesSupported() && !noticesBlocked() && !settings.settings().notify && !settings.settings().notifyAsked);
        const turnOn = async () =>
        {
            setBusy.set(true);

            try
            {
                if (await allowNotices())
                {
                    settings.update({ notify: true, notifyAsked: true });
                    await keepReach(true);
                }
                else
                {
                    settings.update({ notifyAsked: true });
                }
            }
            catch
            {
                settings.update({ notifyAsked: true });
            }
            finally
            {
                setBusy.set(false);
            }
        };
        onMount(() => {
            if (asking() && noticesAllowed())
            {
                void turnOn();
            }
        });

        return h('div', { class: 'contents' },
            Show({
                get when() { return homeScreen(); },
                children: () => h('div',
                    {
                        class: 'z-banner flex flex-wrap items-center gap-x-3 gap-y-1 bg-accent/15 py-1 ps-4 pe-2 text-ui-sm text-text',
                        role: 'region',
                        'data-notify-home': true,
                        'aria-label': () => locale.t('notify.device.title')
                    },
                    Icon({ name: 'bell', get size() { return 16; }, class: 'shrink-0 text-accent' }),
                    h('p', { class: 'min-w-0 flex-1 py-1 font-semibold' }, () => locale.t('notify.ask.ios')),
                    Button({
                        variant: 'ghost',
                        size: 'sm',
                        class: 'shrink-0',
                        onClick: () => settings.update({ notifyAsked: true }),
                        children: () => locale.t('notice.gotIt')
                    })
                )
            }),
            Show({
                get when() { return asking(); },
                children: () => h('div',
                    {
                        class: 'z-banner flex flex-wrap items-center gap-x-3 gap-y-1 bg-accent/15 py-1 ps-4 pe-2 text-ui-sm text-text',
                        role: 'region',
                        'data-notify-ask': true,
                        'aria-label': () => locale.t('notify.device.title')
                    },
                    Icon({ name: 'bell', get size() { return 16; }, class: 'shrink-0 text-accent' }),
                    h('p', { class: 'min-w-0 flex-1 py-1 font-semibold' }, () => locale.t('notify.ask.lead')),
                    h('span', { class: 'flex shrink-0 items-center gap-1' },
                        Button({
                            variant: 'ghost',
                            size: 'sm',
                            get disabled() { return busy(); },
                            onClick: () => settings.update({ notifyAsked: true }),
                            children: () => locale.t('notify.ask.later')
                        }),
                        Button({
                            variant: 'primary',
                            size: 'sm',
                            leading: 'bell',
                            get loading() { return busy(); },
                            onClick: () => void turnOn(),
                            children: () => locale.t('notify.ask.on')
                        })
                    )
                )
            })
        );
    });
}
