import { componentScope } from 'azerothjs';

import Select from '../ui/select.component.ts';
import { LOCALES, LOCALE_LABEL, useLocale, type Locale } from '../../stores/locale.store.ts';

const OPTIONS = LOCALES.map((name) => ({ value: name, label: LOCALE_LABEL[name], lang: name, image: `/flags/${ name }.svg` }));

export default function LanguageSwitch(props: { class?: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();

        const press = (next: Locale) =>
        {
            if (locale.locale() !== next)
            {
                locale.setLocale(next);
            }
        };

        return Select({
            get class() { return props.class; },
            get label() { return locale.t('locale.label'); },
            hideLabel: true,
            get value() { return locale.locale(); },
            get options() { return OPTIONS; },
            onChange: (next) => press(next as Locale)
        });
    });
}
