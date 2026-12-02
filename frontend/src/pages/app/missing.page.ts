import { useHead, componentScope } from 'azerothjs';

import Page from '../../components/app/page.component.ts';
import EmptyState from '../../components/ui/empty-state.component.ts';
import { useLocale } from '../../stores/locale.store.ts';

export default function MissingPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();

        useHead({ title: () => locale.t('page.missing.title') });

        return Page({
            get label() { return locale.t('page.missing.title'); },
            children: () => EmptyState({
                icon: 'discover',
                heading: true,
                get title() { return locale.t('page.missing.title'); },
                get lead() { return locale.t('page.missing.lead'); },
                get action() { return locale.t('page.home'); },
                to: '/app',
                class: 'py-16'
            })
        });
    });
}
