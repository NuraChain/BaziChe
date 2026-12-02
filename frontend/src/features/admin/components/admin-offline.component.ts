import { createSignal, onMount, Show, h, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

/** The admin opens no socket, so the browser's own word is all there is to go on: the app's connection strip follows its socket. */
export default function AdminOffline()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const [offline, setOffline] = createSignal(typeof navigator !== 'undefined' && navigator.onLine === false);
        onMount(() => {
            const went = () => setOffline.set(true);
            const back = () => setOffline.set(false);

            window.addEventListener('offline', went);
            window.addEventListener('online', back);

            return () =>
            {
                window.removeEventListener('offline', went);
                window.removeEventListener('online', back);
            };
        });

        return Show({
            get when() { return offline(); },
            children: () => h('div',
                {
                    class: 'z-banner sticky top-[calc(3.5rem+1px+env(safe-area-inset-top,0px))] flex items-center justify-center gap-2 bg-[color-mix(in_oklab,var(--danger)_15%,var(--void))] px-4 py-2 text-ui-sm font-semibold text-danger md:top-0',
                    role: 'status',
                    'aria-live': 'assertive',
                    'data-offline': true
                },
                Icon({ name: 'wifi-off', get size() { return 16; } }),
                h('span', {}, () => locale.t('admin.offline'))
            )
        });
    });
}
