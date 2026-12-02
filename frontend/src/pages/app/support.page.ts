import { componentScope } from 'azerothjs';

import Page from '../../shared/ui/page.component.ts';
import SupportDesk from '../../components/support/desk.component.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';

export default function SupportPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();

        return Page({
            get label() { return locale.t('support.title'); },
            width: 'narrow',
            children: () => SupportDesk({ get staff() { return false; } })
        });
    });
}
