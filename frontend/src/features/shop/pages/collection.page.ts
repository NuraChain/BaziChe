import { useHead, useNavigate, componentScope } from 'azerothjs';

import Page from '../../../shared/ui/page.ts';
import PageHeader from '../../../shared/ui/page-header.ts';
import Collection from '../components/collection.component.ts';
import '../../../locales/shop-catalogue.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useShop } from '../stores/shop.store.ts';
import { leave, useShell } from '../../../shared/stores/shell.store.ts';

export default function CollectionPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const shop = useShop();
        const shell = useShell();
        const { back, replace } = useNavigate();

        useHead({ title: () => locale.t('shop.collection.title') });

        return Page({
            width: 'narrow',
            get label() { return locale.t('shop.collection.title'); },
            onRefresh: () => void shop.refresh(),
            children: () => [
                PageHeader({
                    get title() { return locale.t('shop.collection.title'); },
                    get lead() { return locale.t('shop.collection.lead'); },
                    // Left the way a sheet is: back where it was opened from, or to the shop.
                    onClose: () => leave({ back, replace }, shell.depth(), '/app/shop')
                }),
                Collection()
            ]
        });
    });
}
