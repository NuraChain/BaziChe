import { componentScope } from 'azerothjs';

import Select from './select.ts';
import { LOCALES, LOCALE_LABEL, useLocale, type Locale } from '../i18n/locale.store.ts';

const OPTIONS = LOCALES.map((name) => ({ value: name, label: LOCALE_LABEL[name], lang: name, image: `/flags/${ name }.svg` }));

/** The language picker. `glass` draws its trigger as a pane of the onboarding's glass, for over its sky. */
export default function LanguageSwitch(props: { class?: string; iconOnly?: boolean; glass?: boolean })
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
            get glass() { return props.glass; },
            get icon() { return props.iconOnly === true ? 'language' as const : undefined; },
            get label() { return locale.t('locale.label'); },
            hideLabel: true,
            get value() { return locale.locale(); },
            get options() { return OPTIONS; },
            onChange: (next) => press(next as Locale)
        });
    });
}
