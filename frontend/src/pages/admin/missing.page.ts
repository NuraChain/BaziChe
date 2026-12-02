import { useHead, h, componentScope } from 'azerothjs';

import AdminHead from '../../components/admin/admin-head.component.ts';
import Button from '../../shared/ui/button.component.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';

export default function AdminMissingPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();

        useHead({ title: () => locale.t('page.missing.title') });

        return h('div', { class: 'flex flex-col gap-6' },
            AdminHead({
                get title() { return locale.t('page.missing.title'); },
                get lead() { return locale.t('page.missing.lead'); }
            }),
            h('div', {},
                Button({
                    variant: 'outline',
                    size: 'md',
                    leading: 'home',
                    to: '/admin/overview',
                    children: () => locale.t('admin.home')
                })
            )
        );
    });
}
