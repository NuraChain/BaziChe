import { createSignal, onMount, Show, h, componentScope } from 'azerothjs';

import { client } from '../../../shared/api/api.ts';
import { currentSubscription, keepReach, leaveReach, pushSupported } from '../../notifications/lib/push.ts';
import { allowNotices, noticesAllowed, noticesBlocked, noticesSupported } from '../../admin/lib/system-notice.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useSettings } from '../stores/settings.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import Button from '../../../shared/ui/button.component.ts';
import Panel from '../../../shared/ui/panel.component.ts';

type Standing = 'unsupported' | 'denied' | 'off' | 'on';

export default function DeviceNotices()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const toasts = useToasts();
        const settings = useSettings();
        const [standing, setStanding] = createSignal<Standing>('unsupported');
        const [key, setKey] = createSignal('');
        const [closed, setClosed] = createSignal(false);
        const [busy, setBusy] = createSignal(false);
        const settle = async () =>
        {
            if (!noticesSupported())
            {
                setStanding.set('unsupported');
                return;
            }

            if (noticesBlocked())
            {
                setStanding.set('denied');
                return;
            }

            setStanding.set(settings.settings().notify && noticesAllowed() ? 'on' : 'off');

            const published = await client.notifications.pushKey().catch(() => ({ key: undefined }));

            setKey.set(published.key ?? '');
            setClosed.set(key() !== '' && pushSupported() && await currentSubscription() !== null);
        };
        onMount(() => {
            void settle();
        });
        const turnOn = async () =>
        {
            setBusy.set(true);
            try
            {
                if (!await allowNotices())
                {
                    setStanding.set(noticesBlocked() ? 'denied' : 'off');
                    return;
                }

                settings.update({ notify: true });
                setStanding.set('on');
                setClosed.set(await keepReach(true));
            }
            catch
            {
                toasts.show({ kind: 'warning', text: locale.t('state.errorLead') });
            }
            finally
            {
                setBusy.set(false);
            }
        };

        const turnOff = async () =>
        {
            setBusy.set(true);
            try
            {
                settings.update({ notify: false });
                setStanding.set('off');
                await leaveReach();
                setClosed.set(false);
            }
            catch
            {
                toasts.show({ kind: 'warning', text: locale.t('state.errorLead') });
            }
            finally
            {
                setBusy.set(false);
            }
        };

        return Show({
            get when() { return standing() !== 'unsupported'; },
            children: () => Panel({
                stack: 'sm',
                children: () => [
                    h('div', {},
                        h('h3', { class: 'text-ui-base font-semibold text-text' },
                            () => locale.t('notify.device.title')
                        ),
                        h('p', { class: 'mt-1 text-ui-sm text-muted' }, () => locale.t('notify.device.lead'))
                    ),
                    Show({
                        get when() { return standing() === 'denied'; },
                        children: () => h('p', { class: 'text-ui-sm text-danger' },
                            () => locale.t('notify.device.denied')
                        )
                    }),
                    Show({
                        get when() { return standing() === 'off'; },
                        children: () => Button({
                            variant: 'primary',
                            size: 'sm',
                            leading: 'bell',
                            get loading() { return busy(); },
                            class: 'self-start',
                            onClick: () => void turnOn(),
                            children: () => locale.t('notify.device.enable')
                        })
                    }),
                    Show({
                        get when() { return standing() === 'on'; },
                        children: () => h('div', { class: 'flex flex-wrap items-center gap-x-3 gap-y-2' },
                            h('span', { class: 'flex items-center gap-1.5 text-ui-sm font-semibold text-live' },
                                () => locale.t('notify.device.on')
                            ),
                            h('span', { class: 'text-ui-sm text-muted' },
                                () => locale.t(closed() ? 'notify.device.closed' : 'notify.device.open')
                            ),
                            Button({
                                variant: 'ghost',
                                size: 'sm',
                                get loading() { return busy(); },
                                onClick: () => void turnOff(),
                                children: () => locale.t('notify.device.disable')
                            })
                        )
                    })
                ]
            })
        });
    });
}
