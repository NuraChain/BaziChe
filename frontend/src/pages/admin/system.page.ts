import { useHead, createMemo, onMount, h, componentScope } from 'azerothjs';

import { may } from '../../../../backend/src/contract.ts';
import AdminHead from '../../components/admin/admin-head.component.ts';
import AdminSystemFigures from '../../components/admin/admin-system-figures.component.ts';
import AdminSystemPool from '../../components/admin/admin-system-pool.component.ts';
import AdminSystemSettings from '../../components/admin/admin-system-settings.component.ts';
import { useAdminSystem } from '../../stores/admin-system.store.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import { useSession } from '../../features/account/stores/session.store.ts';

export default function SystemPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const session = useSession();

        useHead({ title: () => locale.t('admin.section.system') });
        const role = createMemo(() => session.account()?.staff ?? null);
        const owner = createMemo(() => may(role(), 'wallet'));
        onMount(() => {
            return () => useAdminSystem().reset();
        });

        return h('div', { class: 'flex flex-col gap-8 @container' },
            AdminHead({
                get title() { return locale.t('admin.section.system'); },
                get lead() { return locale.t('admin.system.lead'); },
                get how() { return locale.t('admin.system.how'); }
            }),
            AdminSystemSettings({ get owner() { return owner(); } }),
            AdminSystemFigures(),
            AdminSystemPool()
        );
    });
}
