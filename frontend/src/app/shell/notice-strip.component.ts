import { onCleanup, untrack, createSignal, createMemo, createEffect, Show, h, componentScope } from 'azerothjs';

import Icon from '../../shared/icons/icon.component.ts';
import { runtime } from '../../shared/lib/runtime.ts';
import { useCatalogue } from '../../features/games/stores/catalogue.store.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import { useSettings } from '../../features/account/stores/settings.store.ts';
import IconButton from '../../shared/ui/icon-button.component.ts';
import { standing } from './notice.ts';

export default function NoticeStrip()
{
    return componentScope(() =>
    {
        const catalogue = useCatalogue();
        const locale = useLocale();
        const settings = useSettings();
        const [now, setNow] = createSignal(runtime().clock.now());
        let stop: () => void = () => undefined;
        const notice = createMemo(() => catalogue.notice());
        const shown = createMemo(() => standing(notice(), settings.settings().noticeSeen, now()));
        const words = createMemo(() =>
        {
            const noticeNow = notice();
            return noticeNow === null ? '' : locale.text(noticeNow);
        });
        createEffect(() => {
            const ends = notice() === null ? null : Date.parse(notice()!.until);

            untrack(() =>
            {
                stop();
                stop = ends === null ? () => undefined : runtime().clock.after(Math.max(0, ends - runtime().clock.now()), () => setNow.set(runtime().clock.now()));
            });
        });
        onCleanup(() => stop());

        const close = () =>
        {
            const id = notice()?.id;

            if (id !== undefined)
            {
                settings.update({ noticeSeen: id });
            }
        };

        return Show({
            get when() { return shown(); },
            children: () => h('div',
                {
                    class: 'z-banner flex items-center gap-2 bg-accent/15 py-1 ps-4 pe-1 text-ui-sm text-text',
                    role: 'status',
                    'data-notice': true
                },
                Icon({ name: 'megaphone', get size() { return 16; }, class: 'shrink-0 text-accent' }),
                h('p', { class: 'min-w-0 flex-1 py-1 font-semibold' }, h('span', { dir: 'auto' }, () => words())),
                IconButton({
                    icon: 'close',
                    size: 'sm',
                    get label() { return locale.t('notice.close'); },
                    get onClick() { return close; }
                })
            )
        });
    });
}
