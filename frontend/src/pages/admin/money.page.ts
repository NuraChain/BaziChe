import { Link, useHead, h, componentScope } from 'azerothjs';

import AdminVault from '../../components/admin/admin-vault.component.ts';
import AdminStakeRate from '../../components/admin/admin-stake-rate.component.ts';
import AdminHead from '../../components/admin/admin-head.component.ts';
import AdminMinters from '../../components/admin/admin-minters.component.ts';
import AdminMarketsMoney from '../../components/admin/admin-markets-money.component.ts';
import AdminShopMoney from '../../components/admin/admin-shop-money.component.ts';
import Icon from '../../shared/icons/icon.component.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';

export default function MoneyPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();

        useHead({ title: () => locale.t('admin.section.money') });

        return h('div', { class: 'flex flex-col' },
            AdminHead({
                get title() { return locale.t('admin.section.money'); },
                get actions()
                {
                    return Link({
                        to: '/admin/money/checks',
                        class: 'inline-flex min-h-11 items-center gap-1.5 text-ui-sm font-semibold text-accent hover:underline md:min-h-0',
                        'data-open-checks': true,
                        children: () => [
                            Icon({ name: 'wallet', get size() { return 16; } }),
                            h('span', {}, () => locale.t('admin.checks.title'))
                        ]
                    });
                }
            }),
            AdminVault(),
            AdminStakeRate(),
            AdminShopMoney(),
            AdminMarketsMoney(),
            AdminMinters()
        );
    });
}
