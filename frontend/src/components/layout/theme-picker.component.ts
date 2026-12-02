import { createMemo, Show, h, componentScope } from 'azerothjs';

import { useLocale } from '../../stores/locale.store.ts';
import { useTheme } from '../../stores/theme.store.ts';
import IconButton from '../ui/icon-button.component.ts';
import Segmented from '../ui/segmented.component.ts';

export default function ThemePicker(props: { compact?: boolean; block?: boolean } = {})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const theme = useTheme();
        const light = createMemo(() => theme.theme() === 'light');
        const items = createMemo(() => [
            { id: 'dark', label: locale.t('theme.dark') },
            { id: 'light', label: locale.t('theme.light') }
        ]);

        return Show({
            get when() { return props.compact === true; },
            fallback: () => h('div', { class: () => props.block === true ? 'w-full' : 'w-48 max-w-full' },
                Segmented({
                    class: 'theme-picker',
                    get items() { return items(); },
                    get value() { return theme.theme(); },
                    get label() { return locale.t('theme.label'); },
                    onChange: (id) => theme.choose(id === 'light' ? 'light' : 'dark'),
                    block: true
                })
            ),
            children: () => IconButton({
                icon: 'palette',
                get label() { return locale.t('theme.lightSwitch'); },
                get pressed() { return light(); },
                class: 'aria-pressed:bg-raised aria-pressed:text-accent',
                onClick: () => theme.choose(light() ? 'dark' : 'light')
            })
        });
    });
}
